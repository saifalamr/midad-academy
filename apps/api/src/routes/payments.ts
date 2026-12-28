import {emit} from '../lib/communication';
import {checkQuote,validateGrant,consume,releaseQuote} from '../lib/discounts';
import { expired, validateApplication } from '../lib/entitlement';
import { minor } from '../lib/finance';
import type { FastifyInstance } from 'fastify';
import Stripe from 'stripe';
type CheckoutParams = NonNullable<
  Parameters<InstanceType<typeof Stripe>['checkout']['sessions']['create']>[0]
>;
type CheckoutSession = Awaited<
  ReturnType<InstanceType<typeof Stripe>['checkout']['sessions']['retrieve']>
>;
type StripeEvent = ReturnType<InstanceType<typeof Stripe>['webhooks']['constructEvent']>;
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { httpError } from '../lib/access';
import { config } from '../config';
import { availableSeat, lockCourse } from '../lib/enrollment';
import { queueFamilyNotification } from '../lib/notifications';
import { parentFor, audit, courseHasEnded } from '../lib/academy-operations';

const stripe = config.STRIPE_SECRET_KEY ? new Stripe(config.STRIPE_SECRET_KEY) : null;

// Unique checkout ID + one transaction make browser/webhook retries atomic.
export async function fulfillCheckout(session: CheckoutSession) {
  if (session.payment_status !== 'paid') throw httpError(402, 'Payment has not completed yet');
  const { courseId, userId, studentId } = session.metadata ?? {};
  if (!courseId || !userId || !studentId || session.client_reference_id !== userId)
    throw httpError(400, 'Checkout information is invalid');
  if (session.metadata?.applicationId) return fulfillApplicationCheckout(session, session.metadata.applicationId, courseId, userId, studentId);
  return prisma.$transaction(async (tx) => {
    const course = await lockCourse(tx, courseId);
    const student = await tx.studentProfile.findUnique({ where: { id: studentId } });
    if (!student || student.userId !== userId)
      throw httpError(400, 'Purchase information is invalid');
    const courseInfo = {
      id: course.id,
      title: course.title,
      price: course.price,
      currency: course.currency,
    };
    const enrollment = await tx.enrollment.findUnique({
      where: { courseId_studentId: { courseId, studentId } },
    });
    const recorded = await tx.payment.findUnique({ where: { providerPaymentId: session.id } });
    // Replayed events must not reactivate a cancelled/paused enrollment.
    if (recorded)
      return {
        enrollment,
        course: courseInfo,
        requiresReview: recorded.requiresReview,
        payment: { amount: recorded.amount, currency: recorded.currency },
      };
    if(session.currency?.toUpperCase()!==course.currency || session.amount_total!==minor(course.price,course.currency,true)) throw httpError(400,'Checkout amount mismatch');
    const reservation = await tx.seatReservation.findUnique({
      where: { checkoutSessionId: session.id },
    });
    if (reservation && (reservation.studentId !== studentId || reservation.courseId !== courseId))
      throw httpError(400, 'Seat reservation does not match checkout');
    const hasSeat = !expired(course) &&
      enrollment?.status !== 'ACTIVE' &&
      (await availableSeat(tx, courseId, course.maxStudents, reservation?.id));
    // A late/legacy checkout without a seat is still recorded as paid, but never
    // silently exceeds capacity. Surface it for academy review/refund.
    const payment = await tx.payment.create({
      data: {
        userId,
        courseId,
        amount: course.price,
        currency: (session.currency ?? course.currency).toUpperCase(),
        status: 'COMPLETED',
        provider: 'stripe',
        providerPaymentId: session.id,
        requiresReview: !hasSeat,
      },
    });
    const activated = hasSeat
      ? await tx.enrollment.upsert({
          where: { courseId_studentId: { courseId, studentId } },
          create: { courseId, studentId },
          update: { status: 'ACTIVE' },
        })
      : enrollment;
    if(hasSeat&&activated){
      await queueFamilyNotification(tx,'ENROLLMENT',activated.id,studentId);
      if(payment.amount>0)await emit(tx,'PAYMENT',payment.id,{studentId,amount:String(payment.amount),currency:payment.currency});
    }
    if (reservation) await tx.seatReservation.delete({ where: { id: reservation.id } });
    return {
      enrollment: activated,
      course: courseInfo,
      requiresReview: !hasSeat,
      payment: { amount: payment.amount, currency: payment.currency },
    };
  });
}

async function fulfillApplicationCheckout(session: CheckoutSession, applicationId: string, courseId: string, userId: string, studentId: string) {
  return prisma.$transaction(async tx => {
    const course = await lockCourse(tx, courseId);
    const application = await tx.courseApplication.findUnique({ where: { id: applicationId }, include: { parent: { select: { userId: true } }, student: { select: { parentId: true } } } });
    if (!application || application.courseId !== courseId || application.studentId !== studentId || application.parent.userId !== userId) throw httpError(400, 'Purchase information is invalid');
    const recorded = await tx.payment.findUnique({ where: { providerPaymentId: session.id } });
    if (recorded) return { applicationId, status: application.status, requiresReview: recorded.requiresReview, payment: { amount: recorded.amount, currency: recorded.currency } };
    const closed=await tx.auditEvent.findFirst({where:{targetId:session.id,action:'DISCOUNT_CHECKOUT_EXPIRED'}});
    if(closed){
      const evidence=closed.details as Record<string,unknown>;
      if(evidence.applicationId!==applicationId||evidence.currency!==session.currency?.toUpperCase()||evidence.units!==session.amount_total)throw httpError(400,'Checkout mismatch');
      const late=await tx.payment.create({data:{userId,courseId,provider:'stripe',providerPaymentId:session.id,amount:Number(evidence.amount),currency:application.currency,status:'COMPLETED',requiresReview:true}});
      await audit(tx,userId,'LATE_SETTLEMENT',late.id,{applicationId,checkoutId:session.id});
      if(application.status==='PAYMENT_READY' && application.paymentStatus==='UNPAID' &&
        !await tx.seatReservation.findUnique({where:{courseId_studentId:{courseId,studentId}}})){
        // Fence another payment while finance reviews the contradictory settlement.
        await tx.courseApplication.update({where:{id:application.id},data:{paymentStatus:'REVIEW',version:{increment:1}}});
      }
      return {applicationId,status:application.status,requiresReview:true,payment:{amount:late.amount,currency:late.currency}};
    }
    checkQuote(application);
    if (session.amount_total !== minor(application.quotedAmount, application.currency,true) || session.currency?.toUpperCase() !== application.currency.toUpperCase()) throw httpError(400, 'Checkout amount does not match application');
    if (application.status !== 'PAYMENT_READY' || application.paymentStatus !== 'UNPAID') throw httpError(409, 'Application is no longer payable');
    const reservation = await tx.seatReservation.findFirst({where:{OR:[{checkoutSessionId:session.id},...(session.metadata?.reservationId?[{id:session.metadata.reservationId,checkoutSessionId:null}]:[])]}});
    if (!reservation || reservation.courseId !== courseId || reservation.studentId !== studentId) throw httpError(400, 'Seat reservation does not match checkout');
    const existing = await tx.enrollment.findUnique({ where: { courseId_studentId: { courseId, studentId } } });
    // A captured payment remains evidence if eligibility changed during Stripe checkout.
    let eligible=application.student.parentId===application.parentId;
    try { await validateGrant(tx,application);await validateApplication(tx,application,course); }
    catch(error){if((error as {statusCode?:number}).statusCode!==409)throw error;eligible=false;}
    const hasSeat = eligible && (existing?.status === 'ACTIVE' || await availableSeat(tx, courseId, course.maxStudents, reservation.id));
    const payment = await tx.payment.create({ data: { applicationId,userId, courseId, amount: application.quotedAmount, currency: application.currency, status: 'COMPLETED', provider: 'stripe', providerPaymentId: session.id, requiresReview: !hasSeat } });
    const redemption=await consume(tx,application,userId);
    if (hasSeat) {
      const enrollment = await tx.enrollment.upsert({ where: { courseId_studentId: { courseId, studentId } }, create: { courseId, studentId }, update: { status: 'ACTIVE' } });
      await tx.courseApplication.update({ where: { id: application.id }, data: { ...redemption,status: 'APPROVED', paymentStatus: 'PAID', paymentReference: session.id, paidAt: new Date(), version: { increment: 1 } } });
      await emit(tx,application.renewalEnrollmentId?'RENEWED':'ENROLLMENT',enrollment.id,{studentId,userId});
      if(payment.amount>0)await emit(tx,'PAYMENT',application.id,{studentId,userId,amount:String(payment.amount),currency:payment.currency});
    } else {
      await tx.courseApplication.update({ where: { id: application.id }, data: { ...redemption,paymentStatus: 'PAID', paymentReference: session.id, paidAt: new Date(), version: { increment: 1 } } });
    }
    await tx.seatReservation.delete({ where: { id: reservation.id } });
    await audit(tx, userId, 'APPLICATION_STRIPE_PAYMENT', application.id, { checkoutId: session.id, requiresReview: !hasSeat });
    return { applicationId, status: hasSeat ? 'APPROVED' : 'PAYMENT_READY', requiresReview: !hasSeat, payment: { amount: payment.amount, currency: payment.currency } };
  });
}

export async function startPaidCheckout(
  course: { id: string; title: string; price: number; currency: string },
  studentId: string,
  userId: string,
  email: string,
  createSession: (params: CheckoutParams) => Promise<CheckoutSession>,
  applicationId?: string
) {
  if(course.price<=0)throw httpError(409,'No online payment due');
  const charge=minor(course.price,course.currency,true);
  const courseId = course.id;
  const expiresAt = new Date(Date.now() + 35 * 60_000);
  const reservation = await prisma.$transaction(async (tx) => {
    const current = await lockCourse(tx, courseId);
    if (expired(current)) throw httpError(409,"Subscription expired");
    if (applicationId) {
      const application = await tx.courseApplication.findUnique({ where: { id: applicationId }, include: { parent: { select: { userId: true } }, student: { select: { parentId: true } } } });
      if(application){await validateGrant(tx,application);await validateApplication(tx,application,current);}
      if (!application || application.parent.userId !== userId || application.student.parentId !== application.parentId || application.studentId !== studentId || application.courseId !== courseId || application.status !== 'PAYMENT_READY' || application.paymentStatus !== 'UNPAID' || application.bankTransferSubmittedAt || !current.onlinePaymentEnabled || courseHasEnded(current) || application.quotedAmount !== course.price || application.currency !== course.currency) throw httpError(409, 'Application is no longer payable');
    }
    const enrollment = await tx.enrollment.findUnique({
      where: { courseId_studentId: { courseId, studentId: studentId } },
    });
    if (enrollment?.status === 'ACTIVE')
      throw httpError(409, 'You are already enrolled in this course');
    if (
      await tx.seatReservation.findUnique({
        where: { courseId_studentId: { courseId, studentId: studentId } },
      })
    )
      throw httpError(409, 'لديك طلب دفع قيد التنفيذ. أكمله أو انتظر انتهاءه.');
    if (!(await availableSeat(tx, courseId, current.maxStudents)))
      throw httpError(409, 'اكتملت مقاعد الدورة. لا يمكن الدفع حاليًا.');
    return tx.seatReservation.create({ data: { courseId, studentId: studentId, expiresAt } });
  });
  let session: CheckoutSession;
  try {
    session = await createSession({
      mode: 'payment',
      payment_method_types: ['card'],
      customer_email: email,
      expires_at: Math.floor(expiresAt.getTime() / 1000),
      client_reference_id: userId,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: course.currency.toLowerCase(),
            unit_amount: charge,
            product_data: { name: course.title },
          },
        },
      ],
      metadata: { reservationId:reservation.id, courseId, userId: userId, studentId: studentId, ...(applicationId ? { applicationId } : {}) },
      success_url: applicationId ? `${config.FRONTEND_URL}/enrollment/confirmation?application=${encodeURIComponent(applicationId)}&session_id={CHECKOUT_SESSION_ID}` : `${config.FRONTEND_URL}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: applicationId ? `${config.FRONTEND_URL}/enrollment/payment?application=${encodeURIComponent(applicationId)}` : `${config.FRONTEND_URL}/payment/cancel`,
    });
  } catch (error) {
    // A timeout after provider acceptance is not proof of failure.
    if(!applicationId || (error instanceof Stripe.errors.StripeInvalidRequestError && error.statusCode===400))
      await prisma.seatReservation.deleteMany({ where: { id: reservation.id } });
    throw error;
  }
  await prisma.seatReservation.update({
    where: { id: reservation.id },
    data: { checkoutSessionId: session.id },
  });
  return { type: 'checkout', url: session.url };
}

export async function paymentRoutes(app: FastifyInstance) {
  app.post<{ Params: { id: string } }>('/applications/:id/checkout', { preHandler: [app.authenticate] }, async (request) => {
    if (!stripe) throw httpError(503, 'Payment service is not configured');
    const parent = await parentFor(request.user);
    const application = await prisma.courseApplication.findFirst({ where: { id: request.params.id, parentId: parent.id, student: { parentId: parent.id } }, include: { course: true, parent: { select: { user: { select: { email: true } } } } } });
    if (!application) throw httpError(404, 'Application not found');
    if (application.status !== 'PAYMENT_READY' || application.paymentStatus !== 'UNPAID' || application.bankTransferSubmittedAt || !application.course.onlinePaymentEnabled || courseHasEnded(application.course)) throw httpError(409, 'Online payment is not available for this application');
    if (application.quotedAmount <= 0) throw httpError(409, 'No online payment is due');
    await validateApplication(prisma,application,application.course);
    await validateGrant(prisma,application);
    const account=await stripe.accounts.retrieveCurrent();
    if(!account.country || !(await stripe.countrySpecs.retrieve(account.country)).supported_payment_currencies.includes(application.currency.toLowerCase())) throw httpError(400,'Unsupported checkout currency');
    return { data: await startPaidCheckout({ id: application.courseId, title: application.course.title, price: application.quotedAmount, currency: application.currency }, application.studentId, request.user.id, application.parent.user.email, params => stripe.checkout.sessions.create(params), application.id) };
  });
  app.post('/applications/confirm', { preHandler: [app.authenticate] }, async (request) => {
    if (!stripe) throw httpError(503, 'Payment service is not configured');
    const parent = await parentFor(request.user);
    const { sessionId } = z.object({ sessionId: z.string().min(1) }).parse(request.body);
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.client_reference_id !== request.user.id || !session.metadata?.applicationId) throw httpError(403, 'Checkout session does not belong to this parent');
    const application = await prisma.courseApplication.findFirst({ where: { id: session.metadata.applicationId, parentId: parent.id, student: { parentId: parent.id } } });
    if (!application) throw httpError(404, 'Application not found');
    return { data: await fulfillCheckout(session) };
  });
  app.post('/create-checkout', { preHandler: [app.authenticate] }, async (request, reply) => {
    return reply
      .status(403)
      .send({
        error:
          'تسجيل الدورات الشهرية يتم عبر ولي الأمر والإدارة، وليس الدفع الذاتي من حساب الطالب.',
      });
  });
  app.post('/confirm', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT')
      return reply.status(403).send({ error: 'Only students can confirm purchases' });
    if (!stripe) return reply.status(503).send({ error: 'Payment service is not configured' });
    const { sessionId } = z.object({ sessionId: z.string().min(1) }).parse(request.body);
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.client_reference_id !== request.user.id)
      return reply.status(403).send({ error: 'This checkout session does not belong to you' });
    return reply.send({ data: await fulfillCheckout(session) });
  });
  await app.register(async (webhooks) => {
    webhooks.removeContentTypeParser('application/json');
    webhooks.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) =>
      done(null, body)
    );
    webhooks.post('/webhook', { config: { rateLimit: false } }, async (request, reply) => {
      if (!stripe || !config.STRIPE_WEBHOOK_SECRET)
        return reply.status(503).send({ error: 'Webhook is not configured' });
      let event: StripeEvent;
      try {
        event = stripe.webhooks.constructEvent(
          request.body as string,
          request.headers['stripe-signature'] as string,
          config.STRIPE_WEBHOOK_SECRET
        );
      } catch {
        return reply.status(400).send({ error: 'Invalid webhook signature' });
      }
      if (
        event.type === 'checkout.session.completed' ||
        event.type === 'checkout.session.async_payment_succeeded'
      ) {
        const session = event.data.object as CheckoutSession;
        if (session.payment_status === 'paid') {
          const result = await fulfillCheckout(session);
          if (result.requiresReview)
            app.log.warn({ checkoutId: session.id }, 'Paid checkout requires academy review');
        }
      }
      if (event.type === 'checkout.session.expired' || event.type==='checkout.session.async_payment_failed') {
        const session = event.data.object as CheckoutSession;
        if(session.payment_status==='paid')return reply.send({received:true});
        const reservation=await prisma.seatReservation.findFirst({where:{OR:[{checkoutSessionId:session.id},
          ...(session.metadata?.reservationId?[{id:session.metadata.reservationId,checkoutSessionId:null}]:[])]}});
        if (reservation)
          await prisma.$transaction(async (tx) => {
            await lockCourse(tx, reservation.courseId);
            const removed=await tx.seatReservation.deleteMany({where:{id:reservation.id,checkoutSessionId:reservation.checkoutSessionId}});
            if(!removed.count)return;
            const order=await tx.courseApplication.findUnique({where:{courseId_studentId:{courseId:reservation.courseId,studentId:reservation.studentId}},include:{parent:true}});
            if(!order?.pricing||order.paymentStatus!=='UNPAID')return;
            if(session.metadata?.applicationId!==order.id||session.payment_status!=='unpaid')throw httpError(409,'Uncertain checkout');
            await audit(tx,order.parent.userId,'DISCOUNT_CHECKOUT_EXPIRED',session.id,{applicationId:order.id,amount:order.quotedAmount,units:minor(order.quotedAmount,order.currency,true),currency:order.currency,pricing:order.pricing});
            if(order.couponState==='RESERVED'){
              await releaseQuote(tx,order,order.parent.userId);
              await tx.courseApplication.update({where:{id:order.id},data:{couponState:'RELEASED',version:{increment:1}}});
            }
          });
      }
      return reply.send({ received: true });
    });
  });
}

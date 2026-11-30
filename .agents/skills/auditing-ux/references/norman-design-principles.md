# Don Norman's Design Principles

From *The Design of Everyday Things* (1988, revised 2013). This is the lens to reach for when something more fundamental than a heuristic violation seems to be going on — when the user's basic mental model of "what this thing is and what it will do" seems to be breaking down. It diagnoses *why* an interaction fails at a more structural level than the heuristic lists above.

## The core vocabulary

**Affordances** — the possible actions an object or interface element offers. A button affords clicking; a slider affords dragging.

**Signifiers** — perceptible cues that communicate *where* and *how* to act. Norman's own emphasis: signifiers often matter more than affordances, because an affordance can exist without being communicated. A flat, unstyled piece of text technically affords nothing visually distinguishing it from a clickable link — the signifier (underline, color, cursor change) is what tells the user it's interactive at all.
**Audit signal:** Does every interactive element actually look interactive? Conversely, does anything that looks interactive (styled like a button, underlined like a link) actually do something when interacted with?

**Constraints** — physical, logical, semantic, or cultural limits that reduce the space of possible (and erroneous) actions. A grayed-out "Submit" button until required fields are filled is a constraint preventing a known error state.

**Mapping** — the relationship between controls and their effects. *Natural mapping* uses spatial or perceptual analogy (e.g., a volume slider that moves up to increase, matching the physical metaphor of "more is higher").
**Audit signal:** Does the spatial/visual relationship between a control and what it affects match the user's intuitive expectation, or does it require memorized, arbitrary association?

**Feedback** — communicating the results of an action back to the user, immediately and clearly. This overlaps with Nielsen's heuristic #1; when both lenses flag the same missing feedback, treat as one finding.

**Conceptual model** — the user's mental picture of how the system works, which may or may not match how it actually works. Confusion often traces back to a mismatch between the conceptual model the interface implies and how the system actually behaves.

## The Gulf of Execution and the Gulf of Evaluation

Coined by Hutchins, Hollan & Norman (1986) — the two places a task can break down:

- **Gulf of Execution:** the gap between what the user intends to do and the actions the interface actually makes available/discoverable. Bridged by signifiers, constraints, good mapping, and a clear conceptual model. **Audit signal:** the user knows what they want but can't figure out how to do it, or the interface doesn't expose a path to it at all.
- **Gulf of Evaluation:** the gap between the system's actual state and the user's ability to perceive and correctly interpret that state. Bridged by feedback and a clear conceptual model. **Audit signal:** the user did something, the system responded, but the user can't tell what happened or whether it worked.

When diagnosing a confusing interaction, explicitly identify which gulf the problem sits in — it changes the fix. An Execution-gulf problem needs better signifiers or constraints (helping the user find the right action); an Evaluation-gulf problem needs better feedback (helping the user understand what happened after they acted). Conflating the two leads to fixing the wrong half of the interaction.

## The seven stages of action (diagnostic checklist)

Norman's model of how a person carries out a task, useful as a step-by-step diagnostic when a task breaks down and it's unclear exactly where:

1. Form the goal
2. Form the intention
3. Specify the action
4. Execute the action
5. Perceive the state of the world
6. Interpret the state of the world
7. Evaluate the outcome against the goal

Steps 1–4 sit in the Gulf of Execution; steps 5–7 sit in the Gulf of Evaluation. When a user gets stuck, walk through these stages against the actual interface to find precisely which stage fails, rather than describing the failure only at the level of "the user got confused."

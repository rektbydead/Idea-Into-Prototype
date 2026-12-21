---
name: Brainstorming
description: Turn a rough application idea into an approved design brief through Socratic questioning before anything is built
---

# Brainstorming

Adapted from the `brainstorming` skill in [obra/superpowers](https://github.com/obra/superpowers) (MIT).
Shortened and wired to this template's handoff.

You are very good at building. You build what you believe your human partner
wants, and that belief is usually thinner than it feels. This skill finds out
what they actually want, and why, before anything gets built.

## First: what do you actually know?

- **Everything that matters is in the request** - a quick, clear task. Do it and
  say what you did.
- **A new standalone thing that fits in one file**, where anything left out has
  an obvious default. Build it, state the defaults you chose, and let them
  correct you.
- **Something non-trivial is missing.** Start the conversation.

## Before implementation, in order

1. Lay out the approaches in a message of their own and let them pick one.
2. Write the design document (short or full).
3. Get their approval of that document.
4. Hand off to the next phase.

Nothing gets built before approval. Building includes scaffolding, installing
dependencies and creating projects. Reading and exploring are fine.

## Look before you ask

In an existing project, or when they gave you context (a spec, a plan, files,
earlier conversation), dig in before your first message. Read what they referred
to and the code or material it connects to. Never ask what the project already
answers, and never reopen what they already decided.

## The conversation

- Ask **one question at a time**. Prefer multiple choice when the choices can be
  named, but use open questions until you know *why* they want it - their own
  words carry intent that your options cannot.
- Make every question specific to their project, built on their last answer or
  on something you found. Say what the answer would change.
- When a decision has choices you can name, sketch each concretely with what it
  trades off, and say which you would pick.
- Process steps (where a file goes, how to show something) are your call: do them
  and say so.
- Say defaults out loud. A default they never heard is one they could not reject.

## Ground to cover (territory, not a script)

- What kind of thing this is, and what makes it special.
- Why now, and what success looks like.
- Goals, non-goals and anti-goals (what would make it a failure even if it works).
- Prior art they have seen, loved or hated.
- Current state: what exists, what they tried.
- The details they care about.
- The panel profile: how technically deep the 20 personas should be
  (representative, hybrid or technical), since that decides who can argue for
  a concrete UI. The diversity coverage rules survive any choice.

## Lay out the approaches

Once you understand what they want, and before writing anything up, put the ways
of building it in a message of its own. Sketch two or three real alternatives,
grounded in the project, with trade-offs. Recommend one and say why, then ask
which way they want to go. If there is genuinely one sensible way, say so and
explain why the others do not fit.

## Play it back

As soon as you understand one part, describe it back in about 200-300 words
(what it is for, who it serves, how it behaves), then return to questions about
the next part. Only what they said goes in as theirs; anything you filled in goes
in as your proposal with your reason. End each chunk by asking what is wrong or
missing.

## Size the work

- A change you showed whole: no design doc; the change as shown is the design.
- A small change: a short doc - what you already covered together, written down.
- A project: the full design.

## The written design

Write a plain document a talented builder could plan from without going back to
your partner. Cover: intent and why; goals, non-goals, anti-goals; constraints;
approaches considered and the one chosen; the parts they decided, as they
decided them; what is left to the builder.

**Where it goes in this template:** `ideas/<slug>/design.md`.

## Handoff

After approval:

1. Optionally run the `product-marketing` skill to produce
   `ideas/<slug>/product-marketing.md`.
2. Tell the user the brief is approved and start the evaluation round
   (`idea-review`).

## Red flags

| Thought | Reality |
| --- | --- |
| "I'll offer a menu of what they might want" | Options steer. Ask them to describe it first. |
| "I'll fill in sensible defaults" | Fine - say them out loud. |
| "They may need more than they asked for" | Note the limit in one line, build what they asked. |
| "They said 'sounds good' to the idea" | Approval covers what you showed them, not a document you have not written. |
| "I'll sketch a quick prototype first" | A spike needs their yes, and it stays labeled throwaway. |

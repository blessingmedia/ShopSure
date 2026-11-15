---
name: github-checkpoint
description: Preserve ShopSure coding progress on GitHub through frequent reviewed commits and remote checkpoints. Use for every ShopSure implementation task and before handoff or interruption.
---

# GitHub checkpoints

The user explicitly wants ShopSure work backed up remotely throughout implementation.

- Inspect status, branch, remotes and existing work before changing files. Preserve unrelated edits.
- Work on a short feature branch; after each coherent increment, run its relevant checks, inspect the diff, commit the scoped source/tests/docs and push the branch. Do not wait until the whole feature is complete.
- If a task is interrupted with incomplete but valuable work, save a clearly labeled checkpoint on the feature branch after checking it contains no secrets or private runtime data. Record outstanding failures; never represent a checkpoint as verified.
- Exclude credentials, OAuth tokens, private environment files, local databases, dependencies and build output. Include source, lockfiles, relevant tests, documentation and intentional evidence.
- Never force-push, reset away work or overwrite remote changes. If a normal push fails, preserve the local commit, explain the blocker and resolve ordinary divergence without discarding changes.
- Merge to main only after requested verification passes and when authorized by the task. Push main and verify the remote ref matches local HEAD; check for leftover changes.
- Report the branch/commit and remote backup status accurately. Local commits alone do not protect against machine loss.

This instruction does not authorize publishing unrelated repositories or sending messages. For other repositories, establish the intended remote and publishing authorization from their task context.

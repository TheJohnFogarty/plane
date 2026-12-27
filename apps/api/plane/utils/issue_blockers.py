# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Rules for "blocked by" relations between work items.

A relation row with relation_type "blocked_by" reads: `issue` is blocked by `related_issue`.
A blocker is resolved once it is completed or cancelled.
"""

from plane.db.models import Issue, IssueRelation
from plane.db.models.state import StateGroup

BLOCKED_BY = "blocked_by"
BLOCKED_COMPLETION_CODE = "BLOCKED_BY_OPEN_WORK_ITEMS"
CIRCULAR_BLOCKER_CODE = "CIRCULAR_BLOCKER_RELATION"
RESOLVED_STATE_GROUPS = (StateGroup.COMPLETED.value, StateGroup.CANCELLED.value)

# Upper bound on traversal rounds, so a corrupt graph can never spin forever.
MAX_TRAVERSAL_DEPTH = 1000


def open_blocker_relations(issue_ids):
    """Relations whose blocker is still unresolved, for the given blocked work items.

    Uses the same visibility as the relations list, so a hidden blocker (deleted, archived,
    draft, triage or in an archived project) never blocks.
    """
    return IssueRelation.objects.filter(
        issue_id__in=issue_ids,
        relation_type=BLOCKED_BY,
        related_issue__in=Issue.issue_objects.exclude(state__group__in=RESOLVED_STATE_GROUPS),
    )


def open_blocker_ids(issue_id):
    """Ids of the unresolved work items blocking the given work item."""
    return list(open_blocker_relations([issue_id]).values_list("related_issue_id", flat=True).distinct())


def is_completing(current_state, new_state):
    """True when a state change moves a work item into the completed group."""
    if new_state is None or new_state.group != StateGroup.COMPLETED.value:
        return False
    return current_state is None or current_state.group != StateGroup.COMPLETED.value


def blocked_completion_error(instance, new_state):
    """Error payload when `instance` may not move to `new_state`, else None."""
    if instance is None or instance.pk is None:
        return None
    if not is_completing(getattr(instance, "state", None), new_state):
        return None
    blockers = open_blocker_ids(instance.pk)
    if not blockers:
        return None
    return {
        "error": "This work item is blocked by work items that are not finished yet.",
        "code": BLOCKED_COMPLETION_CODE,
        "blocked_by": [str(blocker) for blocker in blockers],
    }


def _reachable(start_id, source_field, target_field):
    """All work items reachable from start_id by repeatedly following blocked_by relations."""
    seen = set()
    frontier = {start_id}
    for _ in range(MAX_TRAVERSAL_DEPTH):
        if not frontier:
            break
        found = set(
            IssueRelation.objects.filter(relation_type=BLOCKED_BY, **{f"{source_field}__in": frontier}).values_list(
                target_field, flat=True
            )
        )
        frontier = found - seen
        seen |= frontier
    return seen


def circular_blocker_ids(issue_id, other_issue_ids, issue_is_blocker):
    """Ids from other_issue_ids that would close a loop of blockers.

    issue_is_blocker=False: issue_id is to be blocked by each of other_issue_ids.
    issue_is_blocker=True: issue_id is to block each of other_issue_ids.
    """
    others = {str(other) for other in other_issue_ids}
    if not others:
        return []
    if issue_is_blocker:
        # Everything already (transitively) blocking issue_id may not become blocked by it.
        forbidden = _reachable(issue_id, "issue_id", "related_issue_id")
    else:
        # Everything already (transitively) blocked by issue_id may not become its blocker.
        forbidden = _reachable(issue_id, "related_issue_id", "issue_id")
    forbidden_ids = {str(item) for item in forbidden} | {str(issue_id)}
    return sorted(others & forbidden_ids)

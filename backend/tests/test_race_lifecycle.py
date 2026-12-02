import uuid

import pytest

from app.models import PlaySession, RaceRecord, RatingSnapshot, VrAccount


API = "/api/v1"


def draft(seeded_client, session_id, course_id="mario_circuit"):
    response = seeded_client.post(
        f"{API}/play-sessions/{session_id}/races/draft", json={"course_id": course_id}
    )
    assert response.status_code == 201, response.text
    return response.json()["race"]


@pytest.mark.parametrize("action", ["cancel", "undo-last-race"])
@pytest.mark.parametrize("manual_finish", [False, True])
def test_lounge_recalculates_completion_after_removing_a_race(
    seeded_client, db_session, action, manual_finish
):
    session = seeded_client.post(
        f"{API}/play-sessions", json={"source": "lounge", "player_count": 12}
    ).json()
    session_url = f"{API}/play-sessions/{session['id']}"
    race = None
    for _ in range(11 if manual_finish else 12):
        race = draft(seeded_client, session["id"])
        completed = seeded_client.patch(
            f"{API}/race-records/{race['id']}/complete-lounge",
            json={"placement": 12, "score": 0},
        )
        assert completed.status_code == 200, completed.text

    if manual_finish:
        assert seeded_client.post(f"{session_url}/finish").status_code == 200
    before = seeded_client.get(session_url).json()
    assert before["status"] == "completed"
    assert before["completion_reason"] == ("manual" if manual_finish else "auto")

    endpoint = (
        f"{API}/race-records/{race['id']}/cancel"
        if action == "cancel"
        else f"{session_url}/undo-last-race"
    )
    assert seeded_client.post(endpoint).status_code == 200
    db_session.expire_all()
    stored_session = db_session.get(PlaySession, uuid.UUID(session["id"]))
    stored_race = db_session.get(RaceRecord, uuid.UUID(race["id"]))
    assert stored_race.status.value == "cancelled"
    after = seeded_client.get(session_url).json()
    if manual_finish:
        assert stored_session.status.value == after["status"] == "completed"
        assert stored_session.completion_reason == after["completion_reason"] == "manual"
        assert after["completed_at"] == before["completed_at"]
    else:
        assert stored_session.status.value == after["status"] == "active"
        assert stored_session.completion_reason is after["completion_reason"] is None
        assert stored_session.completed_at is after["completed_at"] is None
        assert draft(seeded_client, session["id"])["race_no"] == 12


def test_cancel_middle_race_preserves_order_and_undo_selects_newest(seeded_client):
    session = seeded_client.post(
        f"{API}/play-sessions", json={"source": "lounge", "player_count": 12}
    ).json()
    first, middle, third = [draft(seeded_client, session["id"]) for _ in range(3)]
    assert seeded_client.post(f"{API}/race-records/{middle['id']}/cancel").status_code == 200

    fourth = draft(seeded_client, session["id"])
    assert fourth["race_no"] == 4
    session_url = f"{API}/play-sessions/{session['id']}"
    assert seeded_client.get(f"{session_url}/races").json() == [first, third, fourth]
    undone = seeded_client.post(f"{session_url}/undo-last-race")
    assert undone.status_code == 200
    assert undone.json()["id"] == fourth["id"]


def test_ranked_completion_keeps_selected_course_and_manual_vr_after_rejected_input(
    seeded_client, db_session
):
    session = seeded_client.post(f"{API}/play-sessions", json={"source": "ranked"}).json()
    account_id = uuid.UUID(session["vr_account_id"])
    original_vr = db_session.get(VrAccount, account_id).current_vr
    course_id = "snes_mario_circuit_2"
    race = draft(seeded_client, session["id"], course_id)
    complete_url = f"{API}/race-records/{race['id']}/complete-ranked"
    result = {"placement": 13, "player_count": 12, "rating_before": 8123, "rating_after": 8134}

    assert seeded_client.patch(complete_url, json=result).status_code == 400
    db_session.expire_all()
    assert db_session.get(VrAccount, account_id).current_vr == original_vr
    assert db_session.query(RatingSnapshot).count() == 0
    assert db_session.get(RaceRecord, uuid.UUID(race["id"])).status.value == "draft"

    response = seeded_client.patch(complete_url, json={**result, "placement": 12})
    assert response.status_code == 200, response.text
    assert response.json()["course_id"] == course_id
    assert response.json()["rating_delta"] == 11
    db_session.expire_all()
    snapshot = db_session.query(RatingSnapshot).one()
    assert snapshot.race_record_id == uuid.UUID(race["id"])
    assert snapshot.vr_account_id == account_id
    assert (snapshot.value, snapshot.delta) == (8134, 11)
    assert db_session.get(VrAccount, account_id).current_vr == 8134

#!/usr/bin/env python3
"""Pull worklogs from Jira into Worklog (Jira is only read; Worklog is written through its API).

  bin/jira-sync.py                    dry run: show what would be added
  bin/jira-sync.py --apply            write it
  bin/jira-sync.py --since 2026-11-01 start from a date (default: 45 days ago, because time is logged back-dated)

Environment (nothing is stored in the repo):
  JIRA_EMAIL, JIRA_API_TOKEN          Jira Cloud login (read access)
  WORKLOG_USER, WORKLOG_PASSWORD      Worklog ADMIN login (to write for everyone)
  WORKLOG_API   default https://worklog.androsoft.cz/api.php
  JIRA_SITE     default trafinoil.atlassian.net      JIRA_PROJECTS  default APS,SUP,DS,DIG (APS, HelpDesk, Dispečer, DigiTeam)

Rules: every Jira worklog is identified by its Jira id in worklogs.external_id, so re-runs never duplicate.
An entry typed by hand in Worklog (same user, issue, day and duration, no external_id) is adopted instead
of duplicated. Jira authors are matched to Worklog users by display name (accents/case ignored); authors
without a Worklog user are listed and skipped. Missing issues are created (tracker + project by key prefix).
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import sys
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta


def norm(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s) if not unicodedata.combining(c)).casefold().strip()


def need(name: str) -> str:
    v = os.environ.get(name)
    if not v:
        sys.exit(f"Set {name} (see the header of this script).")
    return v


def http(url: str, headers: dict, body: dict | None = None) -> dict:
    req = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Accept": "application/json", "Content-Type": "application/json", **headers},
                                 method="POST" if body is not None else "GET")
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"HTTP {e.code} from {url.split('?')[0]}: {e.read()[:300].decode(errors='replace')}")


# ── Jira ─────────────────────────────────────────────────────────────────────
def jira_fetch(since: date) -> list[dict]:
    site = os.environ.get("JIRA_SITE", "trafinoil.atlassian.net")
    projects = os.environ.get("JIRA_PROJECTS", "APS,SUP,DS,DIG")
    auth = {"Authorization": "Basic " + base64.b64encode(f"{need('JIRA_EMAIL')}:{need('JIRA_API_TOKEN')}".encode()).decode()}
    jql = f'project IN ({projects}) AND worklogDate >= "{since}"'
    issues, token = [], None
    while True:
        body = {"jql": jql, "maxResults": 100, "fields": ["summary"]}
        if token:
            body["nextPageToken"] = token
        d = http(f"https://{site}/rest/api/3/search/jql", auth, body)
        issues += d["issues"]
        token = d.get("nextPageToken")
        if not token:
            break

    def worklogs(it: dict) -> list[dict]:
        rows, at = [], 0
        while True:
            d = http(f"https://{site}/rest/api/3/issue/{it['key']}/worklog?startAt={at}&maxResults=1000", auth)
            for w in d["worklogs"]:
                if w["started"][:10] >= str(since):
                    rows.append({"id": str(w["id"]), "key": it["key"], "title": it["fields"]["summary"],
                                 "author": w["author"]["displayName"], "started": w["started"][:19].replace("T", " "),
                                 "seconds": int(w["timeSpentSeconds"]), "text": adf_text(w.get("comment"))})
            at += len(d["worklogs"])
            if not d["worklogs"] or at >= d["total"]:
                return rows

    with ThreadPoolExecutor(8) as ex:
        return [w for rows in ex.map(worklogs, issues) for w in rows]


def adf_text(node) -> str:
    """Plain text of a Jira rich-text comment."""
    if not node:
        return ""
    if isinstance(node, str):
        return node
    if node.get("type") == "text":
        return node.get("text", "")
    return " ".join(p for p in (adf_text(c) for c in node.get("content", [])) if p)


def jira_project_name(key: str) -> str:
    site = os.environ.get("JIRA_SITE", "trafinoil.atlassian.net")
    auth = {"Authorization": "Basic " + base64.b64encode(f"{need('JIRA_EMAIL')}:{need('JIRA_API_TOKEN')}".encode()).decode()}
    return http(f"https://{site}/rest/api/3/project/{key}", auth).get("name", key)


# ── Worklog ──────────────────────────────────────────────────────────────────
class Worklog:
    def __init__(self) -> None:
        self.api = os.environ.get("WORKLOG_API", "https://worklog.androsoft.cz/api.php")
        r = http(self.api, {}, {"op": "auth.token", "payload": {"email": need("WORKLOG_USER"), "password": need("WORKLOG_PASSWORD")}})
        self.h = {"Authorization": "Bearer " + r["access_token"]}

    def get(self, path: str) -> list[dict]:
        """GET a table with an OData query; pages through results unless the query has its own $top."""
        q = lambda p: urllib.parse.quote(p, safe="/?=&$'(),:")
        if "$top=" in path:
            return http(f"{self.api}/{q(path)}", self.h)["value"]
        out, skip = [], 0
        while True:
            sep = "&" if "?" in path else "?"
            rows = http(f"{self.api}/{q(path)}{sep}$top=200&$skip={skip}", self.h)["value"]
            out += rows
            if len(rows) < 200:
                return out
            skip += 200

    def mask(self, name: str, **params) -> list[dict]:
        return http(f"{self.api}/_/{name}" + ("?" + urllib.parse.urlencode(params) if params else ""), self.h)["value"]

    def mutate(self, mutations: list[dict]) -> None:
        for i in range(0, len(mutations), 50):
            r = http(self.api, self.h, {"op": "mutation", "payload": {"mutations": mutations[i:i + 50]}})
            if not isinstance(r, dict) or r.get("error") or r.get("errors"):
                sys.exit(f"Worklog refused the write: {json.dumps(r)[:400]}")
            print(f"  wrote {min(i + 50, len(mutations))}/{len(mutations)}")


def check(wl: Worklog, jira: list[dict], users: dict, since: date) -> None:
    """Hours per user and day: Jira vs Worklog (entries typed by hand in Worklog count on the Worklog side only)."""
    names = {uid: n for n, uid in users.items()}
    j: dict[tuple, int] = {}
    for w in jira:
        uid = users.get(norm(w["author"]))
        j[(uid if uid is not None else w["author"], w["started"][:10])] = j.get((uid if uid is not None else w["author"], w["started"][:10]), 0) + w["seconds"]
    w_: dict[tuple, int] = {}
    for r in wl.get(f"worklogs?$filter=started_at ge '{since} 00:00:00'"):
        k = (r["user_id"], r["started_at"][:10])
        w_[k] = w_.get(k, 0) + r["seconds"]
    diffs = [(k, j.get(k, 0), w_.get(k, 0)) for k in sorted(set(j) | set(w_), key=str) if j.get(k, 0) != w_.get(k, 0)]
    per_user: dict = {}
    for (u, _), sec in j.items():
        per_user.setdefault(u, [0, 0])[0] += sec
    for (u, _), sec in w_.items():
        per_user.setdefault(u, [0, 0])[1] += sec
    print(f"Since {since}: hours per user (Jira / Worklog)")
    for u, (a_, b_) in sorted(per_user.items(), key=lambda x: str(x[0])):
        print(f"  {names.get(u, u)!s:<22} {a_ / 3600:7.2f} / {b_ / 3600:7.2f} {'' if a_ == b_ else '  <-- differs'}")
    print(f"Days that differ: {len(diffs)}")
    for (u, d), a_, b_ in diffs[:30]:
        print(f"  {d}  {names.get(u, u)!s:<22} Jira {a_ / 3600:5.2f} h  Worklog {b_ / 3600:5.2f} h")
    # Entry-level detail for the differing days.
    keys = {i["id"]: i["external_key"] for i in wl.get("issues")}
    rows = wl.get(f"worklogs?$filter=started_at ge '{since} 00:00:00'")
    print("Detail (J = Jira worklog id, W = Worklog row id / external_id; 'hand' = typed in Worklog, not from Jira):")
    for (u, d), _, _ in diffs[:30]:
        print(f"  {d} {names.get(u, u)}")
        for w in jira:
            if users.get(norm(w["author"])) == u and w["started"][:10] == d:
                print(f"    J {w['id']:<8} {w['key']:<9} {w['started'][11:16]} {w['seconds'] / 3600:5.2f} h")
        for r in rows:
            if r["user_id"] == u and r["started_at"][:10] == d:
                print(f"    W {r['id']}/{r.get('external_id') or 'hand'} {keys.get(r['issue_id'], '-'):<9} {r['started_at'][11:16]} {r['seconds'] / 3600:5.2f} h")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--apply", action="store_true", help="write to Worklog (default: dry run)")
    ap.add_argument("--check", action="store_true", help="compare hours per user and day (Jira vs Worklog), write nothing")
    ap.add_argument("--since", help="YYYY-MM-DD (default: 45 days ago, because time is logged back-dated)")
    a = ap.parse_args()

    wl = Worklog()
    if a.since:
        since = date.fromisoformat(a.since)
    else:
        # Developers log back-dated time in Jira, so look back a fixed window instead of from the newest entry.
        since = date.today() - timedelta(days=45)
    print(f"Since {since}")

    jira = jira_fetch(since)
    users = {norm(u["display_name"]): u["id"] for u in wl.mask("lookup.users")}
    if a.check:
        check(wl, jira, users, since)
        return
    existing = wl.get(f"worklogs?$filter=started_at ge '{since} 00:00:00'")
    known = {w["external_id"] for w in existing if w.get("external_id")}
    by_ext = {w["external_id"]: w for w in existing if w.get("external_id")}
    jira_ids = {w["id"] for w in jira}
    changed = [(w, by_ext[w["id"]]) for w in jira if w["id"] in by_ext
               and (by_ext[w["id"]]["seconds"] != w["seconds"] or by_ext[w["id"]]["started_at"][:16] != w["started"][:16])]
    gone = [r for r in existing if r.get("external_id") and r["external_id"] not in jira_ids]
    unsynced: dict[tuple, dict] = {}
    for w in existing:
        if not w.get("external_id"):
            unsynced.setdefault((w["user_id"], w["issue_id"], w["started_at"][:10], w["seconds"]), w)

    tracker = next((t for t in wl.get("issue_trackers") if t["type"] == "jira"), None)
    if not tracker:
        sys.exit("No Jira tracker in Worklog (issue_trackers).")
    projects = {p["code"]: p["id"] for p in wl.get("projects")}
    issues = {i["external_key"]: i["id"] for i in wl.get(f"issues?$filter=tracker_id eq {tracker['id']}")}

    todo, skipped_authors, adopted = [], {}, []
    new_issues: dict[str, dict] = {}
    for w in sorted(jira, key=lambda x: x["started"]):
        if w["id"] in known:
            continue
        uid = users.get(norm(w["author"]))
        if uid is None:
            skipped_authors[w["author"]] = skipped_authors.get(w["author"], 0) + 1
            continue
        if w["key"] not in issues:
            new_issues[w["key"]] = {"tracker_id": tracker["id"], "external_key": w["key"], "title": w["title"][:500],
                                    "project_id": projects.get(w["key"].split("-")[0])}
        iid = issues.get(w["key"])
        match = unsynced.pop((uid, iid, w["started"][:10], w["seconds"]), None) if iid else None
        (adopted if match else todo).append((w, uid, match))

    print(f"Jira worklogs since then: {len(jira)}, already in Worklog: {sum(1 for w in jira if w['id'] in known)}")
    mp = sorted({k.split("-")[0] for k in new_issues} - set(projects))
    if mp:
        print(f"New projects to create: {', '.join(mp)}")
    print(f"To add: {len(todo)}, to adopt (hand-typed duplicates): {len(adopted)}, new issues: {len(new_issues)}")
    print(f"Changed in Jira since import (hours/time): {len(changed)}")
    for w, r in changed[:10]:
        print(f"  ~ {w['key']:<9} {w['author']}: {r['seconds'] / 3600:.2f} h {r['started_at'][:16]} -> {w['seconds'] / 3600:.2f} h {w['started'][:16]}")
    if gone:
        print(f"In Worklog with a Jira id but not found in Jira for these projects (deleted there, or other project): {len(gone)} (not touched)")
    for who, n in skipped_authors.items():
        print(f"  skipped {n} from '{who}': no matching Worklog user")
    for w, uid, _ in todo[:15]:
        print(f"  + {w['started']}  {w['key']:<9} {w['seconds'] / 3600:5.2f} h  {w['author']}")
    if len(todo) > 15:
        print(f"  … and {len(todo) - 15} more")
    if not a.apply:
        print("Dry run. Add --apply to write.")
        return
    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    missing_projects = sorted({k.split("-")[0] for k in new_issues} - set(projects))
    if missing_projects:
        wl.mutate([{"table": "projects", "action": "insert", "data": {"code": c, "name": jira_project_name(c)[:200]}} for c in missing_projects])
        projects = {p["code"]: p["id"] for p in wl.get("projects")}
        for d in new_issues.values():
            d["project_id"] = projects.get(d["external_key"].split("-")[0])
        print(f"  created projects: {', '.join(missing_projects)}")
    if new_issues:
        wl.mutate([{"table": "issues", "action": "insert", "data": d} for d in new_issues.values()])
        issues = {i["external_key"]: i["id"] for i in wl.get(f"issues?$filter=tracker_id eq {tracker['id']}")}
    muts = [{"table": "worklogs", "action": "update", "filter": {"id": r["id"]}, "data": {"seconds": w["seconds"], "started_at": w["started"], "synced_at": now}}
            for w, r in changed]
    muts += [{"table": "worklogs", "action": "update", "filter": {"id": m["id"]}, "data": {"external_id": w["id"], "synced_at": now}}
            for w, _, m in adopted]
    muts += [{"table": "worklogs", "action": "insert",
              "data": {"user_id": uid, "issue_id": issues[w["key"]], "started_at": w["started"], "seconds": w["seconds"],
                       "description": w["text"][:1000] or None, "external_id": w["id"], "synced_at": now}}
             for w, uid, _ in todo]
    wl.mutate(muts)
    stored = {w["external_id"] for w in wl.get(f"worklogs?$filter=started_at ge '{since} 00:00:00'") if w.get("external_id")}
    missing = [w["id"] for w, _, _ in todo + adopted if w["id"] not in stored]
    if missing:
        sys.exit(f"Write NOT confirmed: {len(missing)} of {len(todo) + len(adopted)} Jira worklogs are not in Worklog (e.g. {missing[:5]}).")
    print(f"Verified in Worklog. Done: {len(todo)} added, {len(changed)} updated, {len(adopted)} adopted, {len(new_issues)} issues created.")


if __name__ == "__main__":
    main()

"use client";
import { useState, useEffect, FormEvent } from "react";
import { rank, type Stop } from "./travel";

export function Community({
  view,
  live,
  rows,
  lookup,
  refresh,
}: {
  view: string;
  live: boolean;
  rows: Stop[];
  lookup: (serial: string) => void;
  refresh: () => void;
}) {
  const [leaders, setLeaders] = useState<ReturnType<typeof rank>>([]);
  const [notes, setNotes] = useState<Stop[]>([]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [shared, setShared] = useState(false);
  const [published, setPublished] = useState(false);
  const [alerts, setAlerts] = useState(false);
  const [ready, setReady] = useState(false);
  const [editable, setEditable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const board = view === "leaders";
  const settings = view === "settings";
  const samples = live ? null : rows;
  useEffect(() => {
    setMessage("");
    let active = true;
    async function load() {
      try {
        if (samples) {
          if (board) setLeaders(rank(samples).filter((r) => r.km > 0));
          else
            setMessage(
              "Sign in on the live site to create a profile and receive alerts.",
            );
          return;
        }
        const res = await fetch(
          "/api/community" +
            (board
              ? "?leaders=1"
              : settings
                ? ""
                : "?profile=" + encodeURIComponent(view.slice(8))),
        );
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setMessage(data.message);
          return;
        }
        if (board) setLeaders(data);
        else if (settings) {
          setEditable(true);
          setName(data.name);
          setSlug(data.slug);
          setPublished(data.published);
          setShared(data.published);
          setAlerts(data.alerts);
          setReady(data.emailReady);
        } else {
          setName(data.name);
          setNotes(data.notes);
        }
      } catch {
        if (active) setMessage("Could not load this page. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [view, samples]);
  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await fetch("/api/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, published, alerts }),
      });
      const result = await r.json();
      if (!r.ok) {
        setMessage(result.message);
        return;
      }
      setSlug(result.slug);
      setShared(result.published);
      setMessage("Settings saved.");
      refresh();
    } catch {
      setMessage("Could not save your settings. Try again.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <h2>
        {board
          ? "Most travelled"
          : settings
            ? "My profile"
            : name || "Public profile"}
      </h2>
      {loading ? (
        <p>Loading…</p>
      ) : board ? (
        <>
          <p>Top 50 notes by estimated distance between recorded towns.</p>
          {!leaders.length && !message && (
            <p>Notes appear here once they travel between towns.</p>
          )}
          {leaders.map((row, i) => (
            <button
              className="ranking"
              key={row.serial}
              onClick={() => lookup(row.serial)}
            >
              <b>{i + 1}</b>
              <span>
                {row.serial}
                <small>
                  {row.count} sightings over {row.days}{" "}
                  {row.days === 1 ? "day" : "days"}
                </small>
              </span>
              <strong>{row.km.toLocaleString()} km</strong>
            </button>
          ))}
        </>
      ) : settings && editable ? (
        <form className="settings" onSubmit={save}>
          <p>
            Your name and sightings stay unlinked until you publish a profile.
          </p>
          <label>
            Display name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              required={published}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
            />{" "}
            Publish my profile
          </label>
          <p>
            Anyone can see all your past and future sightings under this name,
            including dates and towns.
          </p>
          {slug && shared && published && (
            <a href={"/?profile=" + slug}>View and share my profile</a>
          )}
          <label>
            <input
              type="checkbox"
              checked={alerts}
              onChange={(e) => setAlerts(e.target.checked)}
            />{" "}
            Email me when someone finds my notes
          </label>
          <p>
            {ready
              ? "Alerts go to your verified account email."
              : "Email delivery is not configured yet. You can save your preference now."}
          </p>
          <button className="solid" disabled={saving}>
            Save settings
          </button>
        </form>
      ) : !settings && name ? (
        <>
          <p>
            {new Set(notes.map((r) => r.serial)).size} distinct notes across{" "}
            {notes.length} sightings
          </p>
          {notes.map((r, i) => (
            <button
              key={i}
              className="ranking"
              onClick={() => lookup(r.serial)}
            >
              <span>
                {r.serial}
                <small>{r.city}</small>
              </span>
              <time>{r.date}</time>
            </button>
          ))}
        </>
      ) : null}
      {message && <p role="status">{message}</p>}
    </>
  );
}

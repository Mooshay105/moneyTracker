"use client";
import { useEffect, useRef, useState, FormEvent } from "react";
import { SignInButton, UserButton, useAuth } from "@clerk/nextjs";
import { Entry, amounts, normalize, today, valid, validate } from "./model";

import { Community } from "./community";
import { Journey } from "./journey";
import { Scanner } from "./scanner";
import places from "./places.json";

const sample = "AA20184632";
const examples: Entry[] = [
  [
    sample,
    5,
    "Wellington",
    "2026-06-14",
    "Got this in change at the Sunday market on the waterfront.",
  ],
  ["BK19486215", 10, "Auckland", "2026-06-13", "From a bakery in Mount Eden."],
  [
    "EH16539274",
    20,
    "Christchurch",
    "2026-06-11",
    "Found tucked inside a birthday card.",
  ],
  [
    sample,
    5,
    "Nelson",
    "2026-05-07",
    "Part of my change at a roadside fruit stall.",
  ],
  [sample, 5, "Dunedin", "2026-02-22", "Picked up at a secondhand bookshop."],
  [
    "FK18364122",
    50,
    "Hamilton",
    "2026-02-10",
    "From a cash machine near the river.",
  ],
].map(([serial, amount, city, date, story], i) => ({
  serial: String(serial),
  amount: Number(amount),
  city: String(city),
  date: String(date),
  story: String(story),
  photo: "/" + i + ".webp",
  id: String(i),
}));
const paths = {
  note: "M2 5h20v14H2z M2 10a5 5 0 0 0 5-5m10 0a5 5 0 0 0 5 5M2 14a5 5 0 0 1 5 5m10 0a5 5 0 0 1 5-5M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  pin: "M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6 6 18",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  search: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0M16 16l5 5",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0",
};
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
function Account({ log = false }: { log?: boolean }) {
  const { isSignedIn } = useAuth();
  return isSignedIn ? (
    log ? (
      <button className="solid">Log note</button>
    ) : (
      <UserButton />
    )
  ) : (
    <SignInButton mode={log ? "redirect" : "modal"}>
      <button type="button" className={log ? "solid" : ""}>
        <Icon name="user" />
        {log ? "Sign in to log a note" : "Sign in"}
      </button>
    </SignInButton>
  );
}
async function compress(file: File) {
  if (!file.size) return "";
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1300 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width * scale;
  canvas.height = bitmap.height * scale;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.78);
}
function display(date: string) {
  return new Date(date + "T12:00:00").toLocaleDateString("en-NZ", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
export default function Tracker({
  live,
  clerk,
}: {
  live: boolean;
  clerk: boolean;
}) {
  const [rows, setRows] = useState<Entry[]>(live ? [] : examples);
  const [query, setQuery] = useState("");
  const [serial, setSerial] = useState("");
  const [mode, setMode] = useState("");
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [revision, setRevision] = useState(0);
  const history = rows.filter((r) => r.serial === serial);
  const recent = rows.filter(
    (r, i) => rows.findIndex((v) => v.serial === r.serial) === i,
  );
  useEffect(() => {
    if (live)
      fetch("/api/sightings")
        .then((r) => {
          if (!r.ok) throw Error();
          return r.json();
        })
        .then((entries: Entry[]) =>
          setRows((old) =>
            [
              ...entries,
              ...old.filter((o) => !entries.some((e) => e.id === o.id)),
            ].sort((a, b) => b.date.localeCompare(a.date)),
          ),
        )
        .catch(() => setWarning("Could not load sightings. Refresh to retry."));
    else
      try {
        setRows(
          [
            ...JSON.parse(localStorage.getItem("notes") || "[]"),
            ...examples,
          ].sort((a, b) => b.date.localeCompare(a.date)),
        );
      } catch {
        setWarning("Browser storage is unavailable.");
      }
  }, [live, revision]);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const key = params.get("note");
    if (key) void lookup(key);
    else if (params.has("profile")) open("profile:" + params.get("profile"));
    else if (params.has("settings")) open("settings");
    else if (params.has("leaders")) open("leaders");
  }, []);
  function open(view: string) {
    setError("");
    setMode(view);
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }
  async function lookup(value: string) {
    const key = normalize(value);
    setQuery(key);
    if (!valid(key)) {
      setWarning(
        "Enter two letters followed by eight digits, like " + sample + ".",
      );
      return;
    }
    setWarning("");
    setBusy(true);
    try {
      if (live) {
        const res = await fetch("/api/sightings?serial=" + key);
        if (!res.ok) throw Error();
        const found: Entry[] = await res.json();
        setRows((old) =>
          [...old.filter((r) => r.serial !== key), ...found].sort((a, b) =>
            b.date.localeCompare(a.date),
          ),
        );
      }
      setSerial(key);
      open("history");
    } catch {
      dialog.current?.close();
      setWarning("Lookup failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const entry = {
        id: crypto.randomUUID(),
        serial: normalize(String(form.get("serial"))),
        amount: Number(form.get("amount")),
        city: String(form.get("city")).trim(),
        date: String(form.get("date")),
        story: String(form.get("story")),
        photo: await compress(form.get("photo") as File),
      };
      const problem = validate(entry);
      if (problem) {
        setError(problem);
        return;
      }
      if (
        rows.some((r) => r.serial === entry.serial && r.amount !== entry.amount)
      ) {
        setError("Check the denomination for this serial number.");
        return;
      }
      if (live) {
        const res = await fetch("/api/sightings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(entry),
        });
        if (!res.ok) {
          setError((await res.json()).message);
          return;
        }
        dialog.current?.close();
        await lookup(entry.serial);
      } else {
        const updated = [entry, ...rows].sort((a, b) =>
          b.date.localeCompare(a.date),
        );
        localStorage.setItem(
          "notes",
          JSON.stringify(updated.filter((r) => r.id.length > 2)),
        );
        setRows(updated);
        setSerial(entry.serial);
        setQuery(entry.serial);
        open("history");
      }
    } catch {
      setError("Could not save. Check your connection or try a smaller photo.");
    } finally {
      setBusy(false);
    }
  }
  const log = () => {
    setSerial(normalize(query));
    open("log");
  };
  return (
    <>
      <header>
        <nav className="wrap flex items-center justify-between">
          <a className="brand" href="/">
            <Icon name="note" />
            NoteTrail
          </a>
          <div className="flex items-center gap-7">
            <button className="help" onClick={() => open("help")}>
              How it works
            </button>
            {clerk ? (
              <Account />
            ) : (
              <button className="signin" onClick={() => open("account")}>
                <Icon name="user" />
                Sign in
              </button>
            )}
            <button className="solid" onClick={log}>
              <Icon name="plus" />
              Log a note
            </button>
          </div>
        </nav>
      </header>
      <main>
        <section className="hero">
          <div className="wrap inner">
            <div className="copy">
              <h1>
                Where has your
                <br />
                note been?
              </h1>
              <p>
                Enter a New Zealand banknote’s serial number to see where it’s
                been and browse photos along the way.
              </p>
              <form
                className="search"
                onSubmit={(e) => {
                  e.preventDefault();
                  lookup(query);
                }}
              >
                <Scanner
                  onStatus={setWarning}
                  onRead={(value) => {
                    setQuery(value);
                    setWarning(
                      "Check the scanned serial, then select Track note.",
                    );
                  }}
                />
                <input
                  aria-label="Serial number"
                  placeholder="Enter serial number"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setWarning("");
                  }}
                  maxLength={20}
                />
                <button className="solid" disabled={busy}>
                  Track note
                  <Icon name="arrow" />
                </button>
              </form>
              {warning ? (
                <div role="alert">{warning}</div>
              ) : (
                <div className="hint">
                  {live ? (
                    "Format example: " + sample
                  ) : (
                    <>
                      Try an example{" "}
                      <button onClick={() => lookup(sample)}>{sample}</button>
                    </>
                  )}
                </div>
              )}
            </div>
            <img className="art" src="/bird.webp" alt="" />
          </div>
        </section>
        <section className="wrap feed">
          <div className="trailnav">
            <button onClick={() => open("leaders")}>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <path d="M6 3h12v5a6 6 0 0 1-12 0zM6 5H2q0 7 6 7m10-7h4q0 7-6 7m-4 2v6m-5 1h10" />
              </svg>
              Leaderboard
            </button>
            <button onClick={() => open("settings")}>
              <Icon name="user" />
              My profile
            </button>
          </div>
          <div className="flex items-center justify-between">
            <h2>Recent sightings</h2>
            {recent.length > 3 && (
              <button onClick={() => setExpanded(!expanded)}>
                {expanded ? "Show fewer" : "View all"}
                <Icon name="arrow" />
              </button>
            )}
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {recent.slice(0, expanded ? undefined : 3).map((r) => (
              <button
                className="card"
                key={r.id}
                onClick={() => lookup(r.serial)}
              >
                {r.photo ? (
                  <img src={r.photo} alt={"$" + r.amount + " banknote"} />
                ) : (
                  <span className="fallback">
                    <Icon name="note" /> No photo
                  </span>
                )}
                <span className="flex justify-between items-center">
                  <strong>{r.serial}</strong>
                  <b>{"$" + r.amount}</b>
                </span>
                <span className="meta">
                  <Icon name="pin" />
                  {r.city}
                  <time>{display(r.date)}</time>
                </span>
              </button>
            ))}
          </div>
          {!recent.length && <p>Log a note to start its history.</p>}
        </section>
      </main>
      <footer className="wrap flex justify-between">
        <span>
          {live
            ? "NoteTrail"
            : "Demo with sample sightings and generated photos"}
        </span>
        <button onClick={() => open("help")}>How it works</button>
      </footer>
      <dialog
        onClose={() => {
          if (dialog.current?.open) return;
          setMode("");
          if (location.search)
            window.history.replaceState(null, "", location.pathname);
        }}
        ref={dialog}
        aria-label="NoteTrail"
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <article>
          <button
            className="close"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <Icon name="close" />
          </button>
          {(mode === "settings" ||
            mode === "leaders" ||
            mode.startsWith("profile:")) && (
            <Community
              key={mode}
              view={mode}
              live={live}
              rows={rows}
              lookup={lookup}
              refresh={() => setRevision((n) => n + 1)}
            />
          )}
          {mode === "help" && (
            <>
              <h2>How it works</h2>
              <p>
                Look for two letters and eight digits on the front of a New
                Zealand banknote. Enter them to see sightings, newest first.
              </p>
              <p>
                Anyone can look up a note. Log the town and date you found it,
                then add a photo if you like. Sightings come from people who use
                NoteTrail, so there may be gaps.
              </p>
              <button className="solid" onClick={log}>
                Log a note
              </button>
            </>
          )}
          {mode === "account" && (
            <>
              <h2>Demo mode</h2>
              <p>
                Sign-in is unavailable in this demo. You can log notes on this
                browser and explore sample histories.
              </p>
              <button className="solid" onClick={log}>
                Log a note
              </button>
            </>
          )}
          {mode === "history" && (
            <>
              <h2>{serial}</h2>
              <p>
                {history.length
                  ? "$" +
                    history[0].amount +
                    " note · " +
                    history.length +
                    (history.length === 1 ? " sighting" : " sightings")
                  : "No sightings yet. Be the first to log this note."}
              </p>
              <button className="solid" onClick={() => open("log")}>
                <Icon name="plus" />
                Log a note
              </button>
              {history.length > 0 && <Journey rows={history} />}
              {history.map((r) => (
                <section className="event" key={r.id}>
                  <strong>
                    <Icon name="pin" />
                    {r.city}
                  </strong>
                  <time>{display(r.date)}</time>
                  {r.photo && (
                    <a
                      href={r.photo}
                      download={
                        r.photo.startsWith("data:")
                          ? r.serial + ".jpg"
                          : undefined
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      <img src={r.photo} alt={"Banknote in " + r.city} />
                    </a>
                  )}
                  <p>{r.story}</p>
                  {r.profile && (
                    <button
                      className="profilelink"
                      onClick={() => open("profile:" + r.profile)}
                    >
                      Logged by {r.alias}
                    </button>
                  )}
                </section>
              ))}
            </>
          )}
          {mode === "log" && (
            <form onSubmit={save}>
              <h2>Log a note</h2>
              <p>
                {live
                  ? "Sightings and photos are public. If you publish a profile, your display name appears with each sighting. Leave out personal details."
                  : "Demo sightings are saved only in this browser."}
              </p>
              <label>
                Serial number
                <input
                  required
                  name="serial"
                  placeholder={sample}
                  value={serial}
                  onChange={(e) => setSerial(e.target.value)}
                />
              </label>
              <Scanner onRead={setSerial} label="Scan serial number" />
              <div className="flex gap-4">
                <label>
                  Value
                  <select name="amount" defaultValue={history[0]?.amount}>
                    {amounts.map((n) => (
                      <option key={n} value={n}>
                        {"$" + n}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Date seen
                  <input
                    name="date"
                    type="date"
                    required
                    defaultValue={today()}
                    max={today()}
                  />
                </label>
              </div>
              <label>
                Town or city
                <input required name="city" list="towns" maxLength={70} />
                <datalist id="towns">
                  {Object.keys(places).map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </label>
              <label>
                Story (optional)
                <textarea name="story" maxLength={500} />
              </label>
              <label>
                Photo (optional)
                <input type="file" name="photo" accept="image/*" />
              </label>
              {error && <div role="alert">{error}</div>}
              <fieldset disabled={busy}>
                {live && clerk ? (
                  <Account log />
                ) : (
                  <button className="solid" disabled={live}>
                    {live ? "Sign-in unavailable" : "Log note"}
                  </button>
                )}
              </fieldset>
            </form>
          )}
        </article>
      </dialog>
    </>
  );
}

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarDays, Share2 } from "lucide-react";
import { Link } from "react-router-dom";
import { getNextDirectTime } from "../services/directCountdown.js";
import "./NextLiveCountdown.css";

const EMPTY_ANNOUNCEMENTS = [];
const DEFAULT_DIRECT_SCHEDULE = [
  { countdownEnabled: true, directDay: "7", directTime: "09:00" },
];

function getScheduledTarget(announcements, now = Date.now()) {
  return (
    getNextDirectTime(announcements, now) ||
    getNextDirectTime(DEFAULT_DIRECT_SCHEDULE, now)
  );
}

function formatCalendarDate(value) {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export default function NextLiveCountdown({
  announcements = EMPTY_ANNOUNCEMENTS,
  isLive = false,
  variant = "full",
}) {
  const [now, setNow] = useState(Date.now);
  const [simulatedLive, setSimulatedLive] = useState(false);
  const [feedback, setFeedback] = useState("");
  const target = useMemo(() => getScheduledTarget(announcements), [announcements]);
  const isCompact = variant === "compact";

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  const isLiveNow = isLive || (target && now >= target) || simulatedLive;
  const secondsRemaining = target ? Math.max(0, Math.floor((target - now) / 1000)) : 0;
  const units = [
    { label: "JOURS", value: Math.floor(secondsRemaining / 86400) },
    { label: "HEURES", value: Math.floor((secondsRemaining % 86400) / 3600) },
    { label: "MINUTES", value: Math.floor((secondsRemaining % 3600) / 60) },
    { label: "SECONDES", value: secondsRemaining % 60 },
  ];
  const scheduledDate = target ? new Date(target) : null;
  const dateLabel = scheduledDate
    ? new Intl.DateTimeFormat("fr-FR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: "Africa/Brazzaville",
      }).format(scheduledDate)
    : "Horaire à confirmer";
  const timeLabel = scheduledDate
    ? new Intl.DateTimeFormat("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: "Africa/Brazzaville",
      }).format(scheduledDate)
    : "";

  const addToCalendar = () => {
    if (!target) return;

    const calendarContent = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//EGC//Direct//FR",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:egc-live-${target}@egc`,
      `DTSTAMP:${formatCalendarDate(Date.now())}`,
      `DTSTART:${formatCalendarDate(target)}`,
      "SUMMARY:Culte général EGC - Direct",
      "LOCATION:En ligne - Brazzaville",
      "DESCRIPTION:Suivez le culte général de l'Église Glorieuse du Christ en direct.",
      "BEGIN:VALARM",
      "TRIGGER:-PT15M",
      "ACTION:DISPLAY",
      "DESCRIPTION:Le direct EGC commence dans 15 minutes.",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const calendarUrl = URL.createObjectURL(
      new Blob([calendarContent], { type: "text/calendar;charset=utf-8" }),
    );
    const downloadLink = document.createElement("a");
    downloadLink.href = calendarUrl;
    downloadLink.download = "direct-egc.ics";
    document.body.appendChild(downloadLink);
    downloadLink.click();
    downloadLink.remove();
    window.setTimeout(() => URL.revokeObjectURL(calendarUrl), 1000);
    setFeedback("Le rappel calendrier a été téléchargé.");
  };

  const shareSchedule = async () => {
    const text = `Prochain direct EGC : ${dateLabel} à ${timeLabel}, heure de Brazzaville.`;
    const url = `${window.location.origin}/live`;

    try {
      if (navigator.share) {
        await navigator.share({ title: "Prochain direct EGC", text, url });
        setFeedback("L’horaire a été partagé.");
        return;
      }

      await navigator.clipboard.writeText(`${text} ${url}`);
      setFeedback("L’horaire a été copié.");
    } catch (error) {
      if (error.name === "AbortError") return;
      console.error("Impossible de partager l’horaire du direct :", error);
      setFeedback("Le partage n’est pas disponible sur cet appareil.");
    }
  };

  return (
    <aside
      className={`live-editorial-next-card${isLiveNow ? " is-live" : ""}${isCompact ? " is-compact" : ""}`}
      aria-label="Compte à rebours du prochain direct EGC"
      data-reveal={isCompact ? "" : undefined}
    >
      <div className="live-editorial-countdown-copy">
        <span className="live-editorial-countdown-kicker">
          {isLiveNow ? "DIRECT · EGC" : "PROCHAIN DIRECT · EGC"}
        </span>
        <strong className="live-editorial-countdown-title">
          {isLiveNow ? "EN DIRECT MAINTENANT" : "Culte général EGC"}
        </strong>
        <small className="live-editorial-countdown-schedule">
          {isLiveNow
            ? simulatedLive
              ? "Simulation de test activée."
              : "Diffusion en cours · Brazzaville"
            : `${dateLabel} · ${timeLabel} · Brazzaville`}
        </small>
      </div>

      {!isLiveNow ? (
        <div
          className="live-editorial-countdown-units"
          role="timer"
          aria-live="off"
          aria-label={`Prochain direct dans ${units[0].value} jours, ${units[1].value} heures, ${units[2].value} minutes et ${units[3].value} secondes`}
        >
          {units.map((unit) => (
            <div className="live-editorial-countdown-unit" key={unit.label}>
              <strong>{String(unit.value).padStart(2, "0")}</strong>
              <span>{unit.label}</span>
            </div>
          ))}
        </div>
      ) : (
        <Link
          className="live-editorial-countdown-live-link is-primary"
          to={isCompact ? "/live" : "#live-player"}
        >
          {isCompact ? "Accéder au direct" : "Accéder au lecteur"}
          <ArrowRight className="live-editorial-countdown-arrow" size={15} aria-hidden="true" />
        </Link>
      )}

      {!isLiveNow && (
        <div className="live-editorial-countdown-actions">
          <button
            className="live-editorial-countdown-action is-primary"
            type="button"
            onClick={addToCalendar}
          >
            <CalendarDays size={15} aria-hidden="true" />
            Ajouter au calendrier
          </button>
          {isCompact ? (
            <Link className="live-editorial-countdown-live-link is-secondary" to="/live">
              Accéder au direct
              <ArrowRight className="live-editorial-countdown-arrow" size={15} aria-hidden="true" />
            </Link>
          ) : (
            <button
              className="live-editorial-countdown-action is-secondary"
              type="button"
              onClick={shareSchedule}
            >
              <Share2 size={15} aria-hidden="true" />
              Partager l’horaire
              <ArrowRight className="live-editorial-countdown-arrow" size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {!isCompact && import.meta.env.DEV && (
        <button
          className="live-editorial-countdown-simulate"
          type="button"
          onClick={() => setSimulatedLive((current) => !current)}
        >
          {simulatedLive ? "Arrêter la simulation" : "Simuler le direct"}
        </button>
      )}

      <p className="live-editorial-countdown-feedback" role="status" aria-live="polite">
        {feedback}
      </p>
    </aside>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Play,
  Radio,
  X,
} from "lucide-react";
import { useScrollReveal } from "../useScrollReveal.js";
import "./ListeningToTheWord.css";

const YOUTUBE_CHANNEL_URL =
  "https://youtube.com/@marcsakala?si=BJeLO8MP7Vvuke8n";

const PAST_EPISODES = [
  {
    id: "episode-10",
    episodeNumber: "10",
    title: "À l'écoute de la Parole de Dieu : La sagesse est-elle importante ?",
    publishedAt: "2026-10-24",
    durationLabel: "35m51s",
    youtubeId: "rFLENY4o-4U",
  },
  {
    id: "episode-09",
    episodeNumber: "09",
    title: "À l'écoute de la Parole de Dieu : La sagesse de Christ plus grande que la sagesse charnelle.",
    publishedAt: "2026-08-08",
    durationLabel: "35m24s",
    youtubeId: "DaskQjWxh7w",
  },
  {
    id: "episode-08",
    episodeNumber: "08",
    title: "À l'écoute de la Parole : Temps de prière et de déclarations prophétiques.",
    publishedAt: "2026-07-21",
    durationLabel: "33m14s",
    youtubeId: "E2oW-P5PVNk",
  },
  {
    id: "episode-07",
    episodeNumber: "07",
    title: "À l'écoute de la Parole",
    publishedAt: "2026-01-31",
    durationLabel: "34m53s",
    youtubeId: "FHXiV_f0HAk",
  },
  {
    id: "episode-06",
    episodeNumber: "06",
    title: "À l'écoute de la Parole : Principes de conduite par l'Esprit III — La paix",
    publishedAt: "2025-11-21",
    durationLabel: "32m18s",
    youtubeId: "K0mT0x6YLjI",
  },
  {
    id: "episode-05",
    episodeNumber: "05",
    title: "À l'écoute de la Parole : L'instruction et la direction divine",
    publishedAt: "2025-11-07",
    durationLabel: "33m38s",
    youtubeId: "QKCGWmE9Epc",
  },
  {
    id: "episode-04",
    episodeNumber: "04",
    title: "À l'écoute de la Parole : Conduit par l'Esprit de vérité dans les choix et les décisions III",
    publishedAt: "2025-11-07",
    durationLabel: "34m43s",
    youtubeId: "vels_Y-p9ys",
  },
  {
    id: "episode-03",
    episodeNumber: "03",
    title: "À l'écoute de la Parole : Conduit par l'Esprit de vérité dans les choix et les décisions II",
    publishedAt: "2025-11-07",
    durationLabel: "31m34s",
    youtubeId: "vZAGVIgv7Gw",
  },
  {
    id: "episode-02",
    episodeNumber: "02",
    title: "À l'écoute de la Parole : Conduit par l'Esprit de vérité dans les choix et les décisions I",
    publishedAt: "2025-10-18",
    durationLabel: "33m25s",
    youtubeId: "ZhHnn7_D1p8",
  },
  {
    id: "episode-01",
    episodeNumber: "01",
    title: "À l'écoute de la Parole : L'Esprit de vérité — Vérité vs réalité",
    publishedAt: "2025-10-06",
    durationLabel: "28m01s",
    youtubeId: "o9wgYohuHe8",
  },
  {
    id: "teaching-2026-06-30",
    title: "À l'écoute de la Parole: Temps de prière et de déclarations prophétiques.",
    publishedAt: "2026-06-30",
    durationLabel: "54m08s",
    youtubeId: "tjsnhOl9lsM",
  },
  {
    id: "teaching-2025-10-06-light",
    title: "À l'écoute de la Parole: La Lumière Brille.",
    publishedAt: "2025-10-06",
    durationLabel: "31m01s",
    youtubeId: "ArwQ_72kY3Q",
  },
  {
    id: "teaching-2025-09-26",
    title: "À l'écoute de la Parole: Le Saint-Esprit, L'Esprit de la présence de Dieu 3",
    publishedAt: "2025-09-26",
    durationLabel: "32m29s",
    youtubeId: "pvp8qP6sNrI",
  },
  {
    id: "teaching-2025-09-23",
    title: "À l'écoute de la Parole: Le Saint-Esprit, L'Esprit de la présence de Dieu 2",
    publishedAt: "2025-09-23",
    durationLabel: "32m41s",
    youtubeId: "bmYJabtYsSY",
  },
  {
    id: "teaching-2025-09-22",
    title: "À l'écoute de la Parole: Le Saint-Esprit, L'Esprit de la présence de Dieu",
    publishedAt: "2025-09-22",
    durationLabel: "32m38s",
    youtubeId: "zIKarYmLwaA",
  },
  {
    id: "teaching-2025-09-16",
    title: "À l'écoute de la Parole: Dieu est avec nous et Il demeure au milieu de nous.",
    publishedAt: "2025-09-16",
    durationLabel: "32m14s",
    youtubeId: "kk__0mzYirI",
  },
  {
    id: "teaching-2025-09-15-grace",
    title: "À l'écoute de la Parole: Vivre une vie de grâce par le Saint-Esprit (vous n'êtes pas seul(e))",
    publishedAt: "2025-09-15",
    durationLabel: "29m32s",
    youtubeId: "rT8CA211_G4",
  },
  {
    id: "teaching-2025-09-15-comforter-2",
    title: "À l'écoute de la Parole: Le Saint-Esprit, l’Esprit Consolateur Partie 2",
    publishedAt: "2025-09-15",
    durationLabel: "31m57s",
    youtubeId: "_BLcFl6fq4c",
  },
  {
    id: "teaching-2025-09-12-comforter",
    title: "À l'écoute de la Parole: Le Saint-Esprit, l’Esprit Consolateur",
    publishedAt: "2025-09-12",
    durationLabel: "32m36s",
    youtubeId: "-LHrvPQxTMY",
  },
  {
    id: "teaching-2025-09-12-grace",
    title: "À l'écoute de la Parole: Vivre une vie de grâce par le Saint-Esprit.",
    publishedAt: "2025-09-12",
    durationLabel: "35m04s",
    youtubeId: "c14iJGnQcGg",
  },
  {
    id: "teaching-2025-06-23",
    title: "Bienvenue à l'écoute de la parole de Dieu: Bâtir une foi forte — Récapitulatif",
    publishedAt: "2025-06-23",
    durationLabel: "30m26s",
    youtubeId: "DZB4BuFYeXs",
  },
  {
    id: "teaching-2025-06-21",
    title: "Bienvenue à l'écoute de la parole de Dieu: Bâtir une foi forte — Récapitulatif",
    publishedAt: "2025-06-21",
    durationLabel: "29m52s",
    youtubeId: "CsQAi_4LaaA",
  },
  {
    id: "teaching-2025-06-16",
    title: "Bienvenue à l'écoute de la parole de Dieu: Bâtir une foi forte — Récapitulatif",
    publishedAt: "2025-06-16",
    durationLabel: "32m09s",
    youtubeId: "rYnp-o9OJwU",
  },
  {
    id: "teaching-2025-06-13",
    title: "À l'écoute de la Parole — Récapitulatif",
    publishedAt: "2025-06-13",
    durationLabel: "25m04s",
    youtubeId: "l7-5kz9emdk",
  },
  {
    id: "teaching-2025-06-09",
    title: "À l'écoute de la Parole: Bâtir une foi forte — Libérer l'Esprit de foi 4",
    publishedAt: "2025-06-09",
    durationLabel: "37m00s",
    youtubeId: "cJnCClaUQEY",
  },
];

function formatEpisodeDate(publishedAt) {
  if (!publishedAt || Number.isNaN(new Date(publishedAt).getTime())) {
    return "Date à renseigner";
  }

  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${publishedAt}T00:00:00Z`));
}

function sortEpisodes(episodes) {
  return [...episodes].sort((a, b) => {
    const aTime = new Date(a.publishedAt).getTime();
    const bTime = new Date(b.publishedAt).getTime();
    if (!Number.isFinite(aTime)) return Number.isFinite(bTime) ? 1 : 0;
    if (!Number.isFinite(bTime)) return -1;
    return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
  });
}

function addAutoplayParams(embedUrl) {
  if (!embedUrl) return "";
  const url = new URL(embedUrl);
  url.searchParams.set("autoplay", "1");
  url.searchParams.set("playsinline", "1");
  return url.toString();
}

function EpisodeCard({ episode, displayNumber, active, onSelect, revealDelay }) {
  const isAvailable = Boolean(episode.youtubeId);
  const thumbnailUrl = isAvailable
    ? `https://img.youtube.com/vi/${episode.youtubeId}/hqdefault.jpg`
    : "";
  const dateLabel = formatEpisodeDate(episode.publishedAt);

  return (
    <button
      type="button"
      data-episode-id={episode.id}
      data-reveal
      style={{ "--reveal-delay": `${revealDelay}ms` }}
      className={`listening-episode group min-w-[280px] overflow-hidden border bg-white text-left transition-[transform,opacity] duration-300 hover:-translate-y-1 hover:scale-[1.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A681F] disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:scale-100 disabled:hover:shadow-sm sm:min-w-[320px] ${
        active ? "border-[#C9A24D]" : "border-[#E5E5E5]"
      }`}
      onClick={onSelect}
      aria-pressed={isAvailable ? active : undefined}
      disabled={!isAvailable}
      aria-label={
        isAvailable
            ? `Lire l'enseignement ${displayNumber} : ${episode.title}`
            : `Enseignement ${displayNumber}, bientôt disponible`
      }
    >
      <span className="relative block aspect-video overflow-hidden bg-[#F1F1F1]">
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt=""
            className="h-full w-full object-cover"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <span className="grid h-full place-items-center text-sm font-medium text-[#555555]">
            Bientôt disponible
          </span>
        )}
        <span className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/75 to-transparent px-3 pb-2 pt-6 text-xs font-semibold text-white">
          <span className="tabular-nums">ENSEIGNEMENT {displayNumber}</span>
          <span className="tabular-nums">{episode.durationLabel}</span>
        </span>
        {active && (
          <span className="absolute left-3 top-3 bg-[#C9A24D] px-2.5 py-1 text-[11px] font-bold text-[#1A1A1A]">
            En lecture
          </span>
        )}
      </span>
      <span className="block p-4">
        <strong className="line-clamp-2 block text-sm leading-5 text-[#1A1A1A]">
          {episode.title}
        </strong>
        <span className="mt-3 block text-xs tabular-nums text-[#555555]">
          {dateLabel}
        </span>
      </span>
    </button>
  );
}

function CatalogueDialog({
  isLive,
  liveVideoId,
  liveEmbedUrl,
  liveStreamUrl,
  selectedEpisode,
  episodes,
  selectedEpisodeId,
  onSelectEpisode,
  onClose,
}) {
  const dialogRef = useRef(null);
  const carouselRef = useRef(null);
  const closeTimerRef = useRef(null);
  const [isClosing, setIsClosing] = useState(false);

  useScrollReveal(dialogRef);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    const previousBodyOverflow = document.body.style.overflow;
    const previousDocumentOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    dialog.showModal();

    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousDocumentOverflow;
    };
  }, []);

  useEffect(() => {
    if (!selectedEpisodeId || isLive) return;
    const activeCard = Array.from(carouselRef.current?.children || []).find(
      (card) => card.dataset.episodeId === selectedEpisodeId,
    );
    const carousel = carouselRef.current;
    if (!activeCard || !carousel) return;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const carouselBounds = carousel.getBoundingClientRect();
    const cardBounds = activeCard.getBoundingClientRect();
    carousel.scrollTo({
      left: Math.max(
        0,
        carousel.scrollLeft +
          cardBounds.left -
          carouselBounds.left -
          (carousel.clientWidth - activeCard.clientWidth) / 2,
      ),
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, [selectedEpisodeId, isLive]);

  const closeCatalogue = () => {
    if (closeTimerRef.current !== null) return;
    setIsClosing(true);
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    closeTimerRef.current = window.setTimeout(() => {
      if (dialogRef.current?.open) dialogRef.current.close();
      closeTimerRef.current = null;
      onClose();
    }, prefersReducedMotion ? 0 : 400);
  };

  const playableEpisodes = episodes.filter((episode) => episode.youtubeId);
  const playableIndex = playableEpisodes.findIndex(
    (episode) => episode.id === selectedEpisode?.id,
  );
  const changeEpisode = (offset) => {
    const nextEpisode = playableEpisodes[playableIndex + offset];
    if (nextEpisode) onSelectEpisode(nextEpisode.id);
  };
  const activeVideoId = isLive ? liveVideoId : selectedEpisode?.youtubeId;
  const embedUrl = isLive
    ? liveEmbedUrl || (liveVideoId ? `https://www.youtube.com/embed/${liveVideoId}?rel=0` : "")
    : activeVideoId
      ? `https://www.youtube.com/embed/${activeVideoId}?rel=0`
      : "";
  const autoplayEmbedUrl = addAutoplayParams(embedUrl);
  const externalUrl = isLive
    ? liveStreamUrl
    : activeVideoId
      ? `https://www.youtube.com/watch?v=${activeVideoId}`
      : YOUTUBE_CHANNEL_URL;
  const featuredTitle = isLive
    ? "Direct du samedi"
    : selectedEpisode?.title || "Choisissez un épisode";
  const featuredDate = isLive
    ? "Chaque samedi"
    : selectedEpisode
      ? formatEpisodeDate(selectedEpisode.publishedAt)
      : "Date à renseigner";
  const featuredDuration = isLive
    ? "En direct"
    : selectedEpisode?.durationLabel || "Durée à renseigner";
  const featuredIndex = episodes.findIndex((episode) => episode.id === selectedEpisode?.id);
  const featuredNumber =
    featuredIndex >= 0
      ? String(episodes.length - featuredIndex).padStart(2, "0")
      : "";

  const scrollCarousel = (direction) => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    carouselRef.current?.scrollBy({
      left: direction * Math.min(window.innerWidth * 0.8, 720),
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  };

  return (
    <dialog
      ref={dialogRef}
      className={`listening-catalog ${isClosing ? "is-closing" : ""}`}
      aria-label="Lecteur À l'écoute de la Parole"
      onCancel={(event) => {
        event.preventDefault();
        closeCatalogue();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeCatalogue();
      }}
    >
      <div className="listening-catalog-scroll">
        <header className="listening-catalog-header">
          <div className="mx-auto grid w-full max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-3 sm:px-6 md:px-10">
            <button
              type="button"
              className="inline-flex min-h-11 w-fit items-center gap-2 text-sm font-semibold text-[#1A1A1A] transition-[transform,opacity] hover:-translate-x-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A681F]"
              onClick={closeCatalogue}
            >
              <ArrowLeft size={17} aria-hidden="true" />
              <span className="hidden sm:inline">Retour à l'accueil</span>
              <span className="sm:hidden">Retour</span>
            </button>
            <span className="text-center text-[10px] font-bold tracking-[0.12em] text-[#8A681F] sm:text-xs">
              {isLive ? "EN DIRECT · SAMEDI" : "CHAQUE SAMEDI"}
            </span>
            <button
              type="button"
              className="inline-flex min-h-11 w-fit items-center justify-self-end gap-2 border border-[#D6D6D6] px-3 text-sm font-semibold text-[#1A1A1A] transition-[transform,opacity] hover:-translate-y-0.5 hover:border-[#C9A24D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A681F] sm:px-4"
              onClick={closeCatalogue}
              autoFocus
            >
              <X size={16} aria-hidden="true" />
              <span>Fermer</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 pb-14 pt-6 sm:px-6 md:px-10 md:pt-9">
          <section aria-labelledby="listening-feature-title" data-reveal>
            <p className="mb-3 text-xs font-bold tracking-[0.18em] text-[#8A681F]">
              À LA UNE
            </p>
            <div className="listening-feature-player relative mx-auto aspect-video w-full overflow-hidden rounded-sm border border-[#E5E5E5] bg-[#0D0D0D] shadow-sm">
              {embedUrl ? (
                <iframe
                  className="absolute inset-0 h-full w-full border-0"
                  src={autoplayEmbedUrl}
                  title={isLive ? "Direct du samedi — À l'écoute de la Parole" : featuredTitle}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : (
                <div className="absolute inset-0 grid place-items-center bg-[#F7F7F7] p-6 text-center">
                  <div className="max-w-sm">
                    {isLive ? (
                      <Radio size={32} strokeWidth={1.5} className="mx-auto text-[#8A681F]" aria-hidden="true" />
                    ) : (
                      <Play size={32} strokeWidth={1.5} className="mx-auto text-[#8A681F]" aria-hidden="true" />
                    )}
                    <p className="mt-4 font-semibold text-[#1A1A1A]">
                      {isLive
                        ? "Le lecteur du direct s'affichera ici."
                        : "La vidéo de cet épisode sera bientôt disponible."}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-[#555555]">
                      {isLive
                        ? "Le direct est accessible sur la chaîne officielle du Pasteur Marc Sakala."
                        : "En attendant, retrouvez les autres épisodes de la série."}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-col gap-5 border-b border-[#E5E5E5] pb-6 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold uppercase tracking-wide text-[#555555]">
                  {!isLive && (
                    <span className="tabular-nums">ENSEIGNEMENT {featuredNumber || "—"}</span>
                  )}
                  <span className="tabular-nums">{featuredDate}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{featuredDuration}</span>
                </div>
                <h1
                  id="listening-feature-title"
                  className="mt-2 font-['Plus_Jakarta_Sans',Inter,Arial,sans-serif] text-2xl font-bold leading-tight tracking-tight text-[#1A1A1A] sm:text-3xl"
                >
                  {featuredTitle}
                </h1>
                <p className="mt-2 text-sm font-semibold text-[#8A681F]">
                  Pasteur Marc Sakala
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-2 border border-[#D6D6D6] px-3 text-sm font-semibold text-[#1A1A1A] transition-[transform,opacity] hover:-translate-y-0.5 hover:border-[#C9A24D] disabled:cursor-not-allowed disabled:opacity-45"
                  onClick={() => changeEpisode(-1)}
                  disabled={isLive || playableIndex <= 0}
                >
                  <ChevronLeft size={17} aria-hidden="true" />
                  Précédent
                </button>
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-2 border border-[#D6D6D6] px-3 text-sm font-semibold text-[#1A1A1A] transition-[transform,opacity] hover:-translate-y-0.5 hover:border-[#C9A24D] disabled:cursor-not-allowed disabled:opacity-45"
                  onClick={() => changeEpisode(1)}
                  disabled={isLive || playableIndex < 0 || playableIndex >= playableEpisodes.length - 1}
                >
                  Suivant
                  <ChevronRight size={17} aria-hidden="true" />
                </button>
                <a
                  className="inline-flex min-h-11 items-center justify-center gap-2 bg-[#C9A24D] px-4 text-sm font-bold text-[#1A1A1A] transition-[transform,opacity] hover:-translate-y-0.5 hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A681F]"
                  href={externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Regarder sur YouTube
                  <ExternalLink size={16} aria-hidden="true" />
                </a>
              </div>
            </div>
          </section>

          <section
            className="mt-8"
            aria-labelledby="listening-episodes-title"
            data-reveal
            style={{ "--reveal-delay": "75ms" }}
          >
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <span className="text-[10px] font-bold tracking-[0.18em] text-[#8A681F]">
                  {episodes.length} ENSEIGNEMENTS · REDIFFUSIONS
                </span>
                <h2
                  id="listening-episodes-title"
                  className="mt-1 font-['Plus_Jakarta_Sans',Inter,Arial,sans-serif] text-xl font-bold tracking-tight text-[#1A1A1A] sm:text-2xl"
                >
                  Tous les enseignements
                </h2>
              </div>
              <div className="hidden gap-2 sm:flex">
                <button
                  type="button"
                  className="grid size-10 place-items-center border border-[#D6D6D6] text-[#1A1A1A] transition-[transform,opacity] hover:-translate-y-0.5 hover:border-[#C9A24D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#8A681F] lg:grid"
                  aria-label="Faire défiler les épisodes vers la gauche"
                  onClick={() => scrollCarousel(-1)}
                >
                  <ChevronLeft size={20} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="grid size-10 place-items-center border border-[#D6D6D6] text-[#1A1A1A] transition-[transform,opacity] hover:-translate-y-0.5 hover:border-[#C9A24D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#8A681F] lg:grid"
                  aria-label="Faire défiler les épisodes vers la droite"
                  onClick={() => scrollCarousel(1)}
                >
                  <ChevronRight size={20} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div
              ref={carouselRef}
              className="listening-episode-shelf flex gap-4 overflow-x-auto scroll-smooth pb-5"
              aria-label="Épisodes triés du plus récent au plus ancien"
            >
              {episodes.map((episode, index) => (
                <EpisodeCard
                  key={episode.id}
                  episode={episode}
                  displayNumber={String(episodes.length - index).padStart(2, "0")}
                  active={!isLive && selectedEpisodeId === episode.id}
                  onSelect={() => onSelectEpisode(episode.id)}
                  revealDelay={Math.min(index * 75, 300)}
                />
              ))}
            </div>
          </section>
        </main>
      </div>
    </dialog>
  );
}

export function ListeningToTheWord({
  coverImage = "/images/a-lecoute-de-la-parole-cover-20261217.jpg",
  isLive = false,
  liveVideoId = "",
  liveEmbedUrl = "",
  liveStreamUrl = YOUTUBE_CHANNEL_URL,
  pastEpisodes = PAST_EPISODES,
}) {
  const [catalogueOpen, setCatalogueOpen] = useState(false);
  const triggerRef = useRef(null);
  const sortedEpisodes = useMemo(() => sortEpisodes(pastEpisodes), [pastEpisodes]);
  const [selectedEpisodeId, setSelectedEpisodeId] = useState(
    () => sortEpisodes(pastEpisodes).find((episode) => episode.youtubeId)?.id || "",
  );
  const selectedEpisode =
    sortedEpisodes.find(
      (episode) => episode.id === selectedEpisodeId && episode.youtubeId,
    ) ||
    sortedEpisodes.find((episode) => episode.youtubeId) ||
    null;

  const closeCatalogue = () => {
    setCatalogueOpen(false);
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  };

  return (
    <>
      <section
        id="a-lecoute-de-la-parole"
        className="listening-home-section bg-white py-12 md:py-16"
        aria-labelledby="listening-home-title"
      >
        <div className="mx-auto w-full max-w-7xl px-5 md:px-10">
          <button
            ref={triggerRef}
            type="button"
            className="listening-home-card group relative block aspect-video w-full overflow-hidden rounded-sm bg-[#F7F7F7] text-left md:aspect-[16/7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8A681F]"
            onClick={() => {
              if (!isLive) {
                setSelectedEpisodeId(
                  sortedEpisodes.find((episode) => episode.youtubeId)?.id || "",
                );
              }
              setCatalogueOpen(true);
            }}
            aria-haspopup="dialog"
            aria-expanded={catalogueOpen}
            aria-label="Regarder les épisodes À l'écoute de la Parole avec le Pasteur Marc Sakala"
          >
            <img
              src={coverImage}
              alt=""
              className="absolute inset-0 z-0 h-full w-full object-cover object-center transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
              data-reveal
              loading="lazy"
              decoding="async"
            />
            <span className="listening-home-shade absolute inset-0 z-10" aria-hidden="true" />
            <span
              className="listening-speaker group absolute bottom-0 right-0 z-[15] h-[96%] w-[54%] sm:h-full sm:w-[62%]"
              aria-hidden="true"
              data-reveal
              style={{ "--reveal-delay": "700ms" }}
            >
              <img
                src="/images/pasteur-marc-sakala-cutout-20261217-trim.png"
                alt=""
                className="h-full w-full object-contain object-[right_bottom] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.05]"
                loading="lazy"
                decoding="async"
              />
              <span className="listening-speaker-name absolute bottom-[5%] right-1/2 translate-x-1/2 translate-y-2 whitespace-nowrap border border-[#E5E5E5] bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#1A1A1A] opacity-0 transition-[transform,opacity] duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                Pasteur Marc Sakala
              </span>
            </span>
            <span className="absolute inset-0 z-20 flex flex-col items-start justify-end p-3 pr-[56%] sm:p-8 sm:pr-[58%] md:p-12 md:pr-[58%]">
              <span className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[0.18em] text-[#F2D38C] sm:text-xs">
                PROGRAMME SPÉCIAL · CHAQUE SAMEDI
                {isLive && (
                  <span className="inline-flex items-center gap-1.5 bg-[#C9A24D] px-2 py-1 text-[10px] tracking-wide text-[#1A1A1A]">
                    <span className="size-1.5 rounded-full bg-[#1A1A1A]" aria-hidden="true" />
                    EN DIRECT
                  </span>
                )}
              </span>
              <h2
                id="listening-home-title"
                className="mt-2 max-w-3xl font-['Plus_Jakarta_Sans',Inter,Arial,sans-serif] text-left text-xl font-bold leading-tight tracking-tight text-white sm:mt-3 sm:text-4xl md:text-5xl"
              >
                À l'écoute de la Parole
              </h2>
              <span className="mt-1 text-xs font-medium text-white sm:mt-2 sm:text-base">
                Pasteur Marc Sakala
              </span>
              <span className="mt-2 inline-flex min-h-9 items-center gap-2 border border-white/75 px-3 text-[9px] font-bold tracking-[0.08em] text-white transition-[transform,opacity] duration-300 group-hover:-translate-y-0.5 group-hover:border-[#C9A24D] group-hover:bg-[#C9A24D] group-hover:text-[#1A1A1A] sm:mt-5 sm:min-h-11 sm:px-4 sm:text-sm sm:tracking-[0.12em]">
                REGARDER LES ÉPISODES
                <ArrowRight size={16} aria-hidden="true" />
              </span>
            </span>
          </button>
        </div>
      </section>

      {catalogueOpen && (
        <CatalogueDialog
          isLive={isLive}
          liveVideoId={liveVideoId}
          liveEmbedUrl={liveEmbedUrl}
          liveStreamUrl={liveStreamUrl}
          selectedEpisode={selectedEpisode}
          episodes={sortedEpisodes}
          selectedEpisodeId={selectedEpisode?.id || ""}
          onSelectEpisode={setSelectedEpisodeId}
          onClose={closeCatalogue}
        />
      )}
    </>
  );
}

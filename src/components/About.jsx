import { useEffect, useRef, useState } from "react";
import { ChevronDown, MapPin } from "lucide-react";
import "./AboutEditorial.css";

const VALUES = [
  {
    title: "La foi en Jésus-Christ",
    content:
      "Nous plaçons notre foi en Jésus-Christ au centre de notre vie. Nous croyons en sa Parole, en son œuvre et en la puissance de sa grâce pour transformer chaque personne.",
  },
  {
    title: "L'amour du prochain",
    content:
      "Nous sommes appelés à aimer, respecter et soutenir notre prochain. Nous voulons être une communauté où chacun est accueilli avec compassion, respect et bienveillance.",
  },
  {
    title: "La prière et la communion",
    content:
      "La prière et la communion fraternelle sont essentielles à notre vie spirituelle. Nous encourageons chacun à développer une relation profonde avec Dieu et avec les autres.",
  },
  {
    title: "Le service de Dieu",
    content:
      "Nous croyons que chaque personne possède des dons et des talents qu'elle peut mettre au service de Dieu et de son Église afin de contribuer à l'œuvre de Dieu.",
  },
];

export default function About({ dark = false }) {
  const pageRef = useRef(null);
  const [openValue, setOpenValue] = useState(null);

  useEffect(() => {
    const root = pageRef.current;
    if (!root) return undefined;

    const targets = [...root.querySelectorAll("[data-about-reveal]")];
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof IntersectionObserver === "undefined"
    ) {
      targets.forEach((element) => element.setAttribute("data-about-reveal", "visible"));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.setAttribute("data-about-reveal", "visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -32px 0px" },
    );

    targets.forEach((element, index) => {
      element.style.setProperty("--about-reveal-delay", `${Math.min(index * 70, 210)}ms`);
      observer.observe(element);
    });

    return () => observer.disconnect();
  }, []);

  const toggleValue = (index) => {
    setOpenValue((current) => (current === index ? null : index));
  };

  return (
    <section
      ref={pageRef}
      className={`about-page${dark ? " is-dark" : ""}`}
      aria-labelledby="about-title"
    >
      <div className="about-content">
        <header className="about-intro" data-about-reveal>
          <span className="about-kicker">QUI SOMMES-NOUS · EGC</span>
          <h1 id="about-title">À propos de l'Église Glorieuse du Christ</h1>
          <span className="about-rule" aria-hidden="true" />
          <p>
            L'Église Glorieuse du Christ est une communauté chrétienne fondée sur la foi en
            Jésus-Christ, l'amour de Dieu et la transformation des vies par la puissance de
            l'Évangile.
          </p>
        </header>

        <div className="about-pillars">
          <article className="about-pillar" data-about-reveal>
            <span className="about-pillar-kicker">01 · NOTRE ENGAGEMENT</span>
            <h2>Notre mission</h2>
            <p>
              Notre mission est de conduire chaque personne à découvrir l'amour de Dieu, à
              grandir dans la foi et à vivre une relation profonde avec Jésus-Christ. Nous
              œuvrons pour apporter l'espérance, la paix et la restauration aux familles et
              aux communautés.
            </p>
          </article>

          <article className="about-pillar" data-about-reveal>
            <span className="about-pillar-kicker">02 · NOTRE HORIZON</span>
            <h2>Notre vision</h2>
            <p>
              Nous croyons en une Église vivante, engagée et remplie de l'Esprit de Dieu, où
              chacun peut trouver sa place, développer ses dons et participer à l'œuvre de
              Dieu dans le monde.
            </p>
          </article>
        </div>

        <section className="about-values" aria-labelledby="about-values-title">
          <div className="about-values-heading" data-about-reveal>
            <span className="about-section-kicker">CE QUI NOUS ANIME</span>
            <h2 id="about-values-title">Nos valeurs</h2>
            <span className="about-rule" aria-hidden="true" />
          </div>

          <div className="about-values-grid">
            {VALUES.map((value, index) => {
              const isOpen = openValue === index;
              const headingId = `about-value-heading-${index}`;
              const detailsId = `about-value-details-${index}`;

              return (
                <article
                  className={`about-value-card${isOpen ? " is-open" : ""}`}
                  data-about-reveal
                  key={value.title}
                >
                  <button
                    className="about-value-trigger"
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={detailsId}
                    id={headingId}
                    onClick={() => toggleValue(index)}
                  >
                    <span className="about-value-number" aria-hidden="true">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="about-value-title">{value.title}</span>
                    <ChevronDown
                      className="about-value-chevron"
                      size={19}
                      aria-hidden="true"
                    />
                  </button>
                  <div
                    className="about-value-panel"
                    id={detailsId}
                    role="region"
                    aria-labelledby={headingId}
                    aria-hidden={!isOpen}
                  >
                    <div className="about-value-panel-inner">
                      <p>{value.content}</p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <p className="about-location" data-about-reveal>
          <MapPin size={16} aria-hidden="true" />
          Brazzaville, République du Congo
        </p>
      </div>
    </section>
  );
}

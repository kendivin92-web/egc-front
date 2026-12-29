
import {
  FaFacebook,
  FaTiktok,
  FaYoutube,
  FaMapMarkerAlt,
  FaEnvelope,
  FaPhone,
  FaDownload,
} from "react-icons/fa";
import { Capacitor } from "@capacitor/core";
import { Link } from "react-router-dom";
import logo from "../assets/logoNew-transparent.png";

export default function Footer({ dark }) {
  if (Capacitor.isNativePlatform()) return null;

  const C = {
    bg: dark ? "#141f2e" : "#f7f6f2",
    card: dark ? "#14243a" : "#ffffff",
    text: dark ? "#f5f5f7" : "#263244",
    sub: dark ? "#a1a1a6" : "#687386",
    border: dark ? "#35445a" : "#e5e3dd",
    accent: "#c9a84c",
  };

  const socialStyle = {
    width: 44,
    height: 44,
    borderRadius: 12,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: C.card,
    border: `1px solid ${C.border}`,
    color: C.sub,
    textDecoration: "none",
    transition: "all 0.2s ease",
  };

  const infoStyle = {
    display: "flex",
    alignItems: "center",
    gap: 10,
    color: C.sub,
    fontSize: 14,
  };

  return (
    <footer
      style={{
        background: C.bg,
        color: C.text,
        borderTop: `1px solid ${C.border}`,
      }}
    >
      <div
        style={{
          maxWidth: 1100,
          margin: "0 auto",
          padding: "32px 18px 20px",
        }}
      >
        {/* =====================================================
            CONTENU PRINCIPAL
        ===================================================== */}

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(260px, 1fr))",
            gap: 30,
          }}
        >
          {/* ===================================================
              À PROPOS
          =================================================== */}

          <div>
            <Link
              to="/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 12,
                marginBottom: 10,
                color: C.text,
                textDecoration: "none",
              }}
            >
              <img
                src={logo}
                alt=""
                width="56"
                height="45"
                loading="lazy"
                decoding="async"
                style={{ objectFit: "contain" }}
              />
              <h3
                style={{
                  margin: 0,
                  fontSize: 17,
                  fontWeight: 700,
                  color: C.text,
                }}
              >
                Église Glorieuse du Christ
              </h3>
            </Link>

            <p
              style={{
                margin: "0 0 18px",
                color: C.sub,
                fontSize: 14,
                lineHeight: 1.6,
              }}
            >
              Venez vivre la présence de Dieu avec nous.
            </p>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <div style={infoStyle}>
                <FaMapMarkerAlt
                  size={15}
                  color={C.accent}
                />
                <span>Brazzaville, Congo</span>
              </div>

              <div style={infoStyle}>
                <FaEnvelope
                  size={14}
                  color={C.accent}
                />
                <span>contact@egliseglorieuse.cd</span>
              </div>

              <div style={infoStyle}>
                <FaPhone
                  size={14}
                  color={C.accent}
                />
                <span>+242 06 752 74 74</span>
              </div>
              {!Capacitor.isNativePlatform() && (
                <Link
                  to="/telecharger"
                  style={{
                    display: "inline-flex",
                    width: "fit-content",
                    alignItems: "center",
                    gap: 9,
                    marginTop: 6,
                    padding: "11px 15px",
                    borderRadius: 12,
                    background: C.accent,
                    color: "#173b70",
                    fontSize: 14,
                    fontWeight: 700,
                    textDecoration: "none",
                  }}
                >
                  <FaDownload size={15} />
                  Télécharger Android
                </Link>
              )}
            </div>
          </div>

          {/* ===================================================
              RÉSEAUX SOCIAUX
          =================================================== */}

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
            }}
          >
            <h3
              style={{
                margin: "0 0 6px",
                fontSize: 16,
                fontWeight: 700,
                color: C.text,
              }}
            >
              Suivez-nous
            </h3>

            <p
              style={{
                margin: "0 0 15px",
                fontSize: 13,
                color: C.sub,
              }}
            >
              Retrouvez-nous sur nos réseaux sociaux.
            </p>

            <div
              style={{
                display: "flex",
                gap: 10,
              }}
            >
              {/* Facebook */}
              <a
                href="https://www.facebook.com/share/1E5L4MRQDH/"
                aria-label="Facebook EGC TV"
                target="_blank"
                rel="noopener noreferrer"
                style={socialStyle}
              >
                <FaFacebook size={19} />
              </a>

              {/* TikTok */}
              <a
                href="https://www.tiktok.com/@egc_tv?_r=1&_t=ZS-9B2tMT6OxXg"
                aria-label="TikTok EGC TV"
                target="_blank"
                rel="noopener noreferrer"
                style={socialStyle}
              >
                <FaTiktok size={19} />
              </a>

              {/* YouTube */}
              <a
                href="https://www.youtube.com/@egliseglorieuseduchrist"
                aria-label="YouTube EGC TV"
                target="_blank"
                rel="noopener noreferrer"
                style={socialStyle}
              >
                <FaYoutube size={20} />
              </a>
            </div>
          </div>
        </div>

        {/* =====================================================
            SÉPARATEUR
        ===================================================== */}

       


        
      </div>

      {/* =======================================================
          MOBILE
      ======================================================= */}

      <style>
        {`
          @media (max-width: 600px) {
            footer > div {
              padding: 26px 16px 18px !important;
            }

            footer h3 {
              letter-spacing: -0.2px;
            }
          }
        `}
      </style>
    </footer>
  );
}

/*
 * Design system reminder: Editorial de Gabinete — marinho quase preto, dourado fosco,
 * tipografia Cormorant Garamond + Manrope, composição assimétrica e movimento discreto.
 */
import "./duarte.css";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import {
  ArrowDownRight,
  ArrowUpRight,
  BriefcaseBusiness,
  ChevronDown,
  Gavel,
  Instagram,
  Mail,
  MapPin,
  Menu,
  Scale,
  ShieldCheck,
  UsersRound,
  X,
} from "lucide-react";

gsap.registerPlugin(ScrollTrigger, SplitText);

const ASSETS = {
  hero: "/manus-storage/duarte-hero-cinematic_c052111c.jpg",
  desk: "/manus-storage/duarte-editorial-desk_6274f712.jpg",
  quietArchitecture: "/manus-storage/duarte-quiet-architecture_ece3a06f.jpg",
  mark: "/manus-storage/duarte-scale-mark_385bc2e9.png",
};

// O prompt mencionou um vídeo fornecido, mas nenhum arquivo de vídeo está disponível nesta versão.
// O elemento abaixo aceita o arquivo real assim que for disponibilizado, usando o poster como fallback.
const HERO_VIDEO_SRC = "";

const navItems = [
  { label: "Início", href: "#inicio" },
  { label: "Advocacia", href: "#advocacia" },
  { label: "Áreas de atuação", href: "#atuacao" },
  { label: "Atendimento", href: "#atendimento" },
  { label: "Contato", href: "#contato" },
];

const practiceAreas = [
  {
    index: "01",
    title: "Direito do Trabalho — Empregado",
    description: "Orientação e defesa nas relações de trabalho.",
    icon: UsersRound,
  },
  {
    index: "02",
    title: "Direito do Trabalho — Patronal/Empresarial",
    description: "Atuação jurídica para empresas e empregadores.",
    icon: BriefcaseBusiness,
  },
  {
    index: "03",
    title: "Direito Civil e de Família",
    description: "Soluções para relações civis e familiares.",
    icon: Scale,
  },
  {
    index: "04",
    title: "Direito Penal — Crime e Execução de Pena",
    description: "Defesa técnica em questões criminais e execução de pena.",
    icon: Gavel,
  },
];

export default function Home() {
  const pageRef = useRef<HTMLDivElement>(null);
  const heroTitleRef = useRef<HTMLHeadingElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) {
      document.body.style.overflow = "";
      return;
    }
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  useEffect(() => {
    const context = gsap.context(() => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        gsap.set(".reveal, .hero-reveal, .hero-line", { clearProps: "all", opacity: 1 });
        return;
      }

      const split = heroTitleRef.current
        ? SplitText.create(heroTitleRef.current, {
            type: "lines",
            linesClass: "hero-line",
          })
        : null;

      const heroTimeline = gsap.timeline({ defaults: { ease: "power3.out" } });
      heroTimeline
        .fromTo(".hero-overlay", { opacity: 0.5 }, { opacity: 1, duration: 1.2 })
        .fromTo(".hero-logo", { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8 }, "-=0.65")
        .fromTo(
          split?.lines ?? ".hero-title",
          { yPercent: 110, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: 1.05, stagger: 0.09 },
          "-=0.3",
        )
        .fromTo(".hero-kicker, .hero-subtitle", { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7 }, "-=0.55")
        .fromTo(".hero-actions .hero-reveal", { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.72, stagger: 0.1 }, "-=0.38")
        .fromTo(".hero-rail", { x: 12, opacity: 0 }, { x: 0, opacity: 1, duration: 0.7 }, "-=0.4");

      gsap.utils.toArray<HTMLElement>(".section-reveal").forEach((section) => {
        const items = section.querySelectorAll<HTMLElement>(".reveal");
        gsap.fromTo(
          items,
          { y: 26, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.85,
            stagger: 0.1,
            ease: "power3.out",
            scrollTrigger: {
              trigger: section,
              start: "top 78%",
              once: true,
            },
          },
        );
      });

      gsap.fromTo(
        ".presentation-photo",
        { x: -34, opacity: 0 },
        {
          x: 0,
          opacity: 1,
          duration: 1,
          ease: "power3.out",
          scrollTrigger: { trigger: "#advocacia", start: "top 72%", once: true },
        },
      );

      gsap.fromTo(
        ".gold-line",
        { scaleX: 0, transformOrigin: "left center" },
        {
          scaleX: 1,
          duration: 1.1,
          ease: "power3.inOut",
          scrollTrigger: { trigger: ".gold-line", start: "top 82%", once: true },
        },
      );

      gsap.fromTo(
        ".practice-card",
        { y: 28, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.8,
          stagger: 0.08,
          ease: "power3.out",
          scrollTrigger: { trigger: "#atuacao", start: "top 72%", once: true },
        },
      );

      gsap.fromTo(
        ".parallax-image",
        { yPercent: -3 },
        {
          yPercent: 3,
          ease: "none",
          scrollTrigger: { trigger: ".personal-photo", start: "top bottom", end: "bottom top", scrub: 1.2 },
        },
      );

      return () => split?.revert();
    }, pageRef);

    return () => context.revert();
  }, []);

  const goToAnchor = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    event.preventDefault();
    const target = document.querySelector(href);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    setMenuOpen(false);
  };

  return (
    <div ref={pageRef} className="duarte-site">
      <header className={`site-header ${scrolled ? "site-header-scrolled" : ""}`}>
        <a href="#inicio" className="brand-lockup" onClick={(event) => goToAnchor(event, "#inicio")} aria-label="Voltar ao início">
          <img className="brand-mark" src={ASSETS.mark} alt="" />
          <span className="brand-name">
            <span>ADVOCACIA</span>
            <strong>DUARTE</strong>
          </span>
        </a>

        <nav className={`desktop-nav ${menuOpen ? "desktop-nav-hidden" : ""}`} aria-label="Navegação principal">
          {navItems.map((item) => (
            <a key={item.href} href={item.href} onClick={(event) => goToAnchor(event, item.href)}>
              {item.label}
            </a>
          ))}
        </nav>

        <a className="header-whatsapp" href="https://wa.me/5517991625203" target="_blank" rel="noreferrer">
          WhatsApp <ArrowUpRight size={14} strokeWidth={1.5} />
        </a>

        <button
          className="menu-toggle"
          type="button"
          aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((current) => !current)}
        >
          {menuOpen ? <X size={22} strokeWidth={1.5} /> : <Menu size={22} strokeWidth={1.5} />}
        </button>
      </header>

      <div className={`mobile-menu ${menuOpen ? "mobile-menu-open" : ""}`} aria-hidden={!menuOpen}>
        <div className="mobile-menu-inner">
          <span className="eyebrow">Navegação</span>
          <nav aria-label="Navegação mobile">
            {navItems.map((item, index) => (
              <a key={item.href} href={item.href} onClick={(event) => goToAnchor(event, item.href)}>
                <span>0{index + 1}</span>
                {item.label}
              </a>
            ))}
          </nav>
          <div className="mobile-menu-footer">
            <span>São José do Rio Preto — SP</span>
            <a href="https://wa.me/5517991625203" target="_blank" rel="noreferrer">
              Falar pelo WhatsApp <ArrowUpRight size={15} />
            </a>
          </div>
        </div>
      </div>

      <main>
        <section id="inicio" className="hero-section" aria-labelledby="hero-title">
          <div className="hero-media" aria-hidden="true">
            <div className="hero-still" style={{ backgroundImage: `url(${ASSETS.hero})` }} />
            <video className="hero-video" autoPlay muted loop playsInline poster={ASSETS.hero}>
              {HERO_VIDEO_SRC ? <source src={HERO_VIDEO_SRC} type="video/mp4" /> : null}
            </video>
            <div className="hero-overlay" />
          </div>
          <div className="hero-grain" aria-hidden="true" />
          <div className="hero-content">
            <span className="eyebrow hero-kicker hero-reveal">Advocacia &amp; estratégia</span>
            <h1 id="hero-title" ref={heroTitleRef} className="hero-title">
              ADVOCACIA DUARTE
            </h1>
            <p className="hero-subtitle hero-reveal">Direito com clareza para decisões que importam.</p>
            <div className="hero-actions">
              <a className="button button-gold hero-reveal" href="https://wa.me/5517991625203" target="_blank" rel="noreferrer">
                Solicitar atendimento <ArrowUpRight size={16} strokeWidth={1.5} />
              </a>
              <a className="button button-line hero-reveal" href="#atuacao" onClick={(event) => goToAnchor(event, "#atuacao")}>
                Conhecer nossa atuação <ArrowDownRight size={16} strokeWidth={1.5} />
              </a>
            </div>
          </div>
          <div className="hero-rail hero-reveal" aria-hidden="true">
            <span>São José do Rio Preto</span>
            <span className="hero-rail-line" />
            <span>Scroll para explorar</span>
          </div>
          <a className="hero-scroll-cue" href="#advocacia" onClick={(event) => goToAnchor(event, "#advocacia")} aria-label="Ir para a apresentação da advocacia">
            <span>01</span>
            <ChevronDown size={16} strokeWidth={1.5} />
          </a>
        </section>

        <section id="advocacia" className="section presentation-section section-reveal" aria-labelledby="presentation-title">
          <div className="section-index reveal">02 <span>/</span> A ADVOCACIA</div>
          <div className="presentation-grid">
            <figure className="presentation-visual presentation-photo reveal">
              <div className="image-frame">
                <img src={ASSETS.desk} alt="Mesa de trabalho em um ambiente jurídico sóbrio" />
                <span className="frame-corner frame-corner-top" />
                <span className="frame-corner frame-corner-bottom" />
              </div>
              <figcaption>Imagem de apoio editorial</figcaption>
            </figure>
            <div className="presentation-copy">
              <span className="eyebrow reveal">Presença que orienta</span>
              <h2 id="presentation-title" className="display-title reveal">
                Estratégia jurídica <em>com presença.</em>
              </h2>
              <div className="gold-line reveal" />
              <blockquote className="quote reveal">
                “Nossos advogados estão aqui para ajudá-lo em qualquer ramo do direito. Conte conosco para resolver seus problemas jurídicos com eficiência!”
              </blockquote>
              <div className="presentation-signature reveal">
                <span className="signature-rule" />
                <span>Advocacia Duarte</span>
              </div>
            </div>
          </div>
        </section>

        <section id="atuacao" className="section practice-section section-reveal" aria-labelledby="practice-title">
          <div className="section-heading-row">
            <div className="section-index reveal">03 <span>/</span> ATUAÇÃO</div>
            <p className="section-note reveal">Uma leitura objetiva das frentes em que podemos ajudar.</p>
          </div>
          <div className="practice-intro">
            <div>
              <span className="eyebrow reveal">Áreas de atuação</span>
              <h2 id="practice-title" className="display-title reveal">
                O direito, <em>por inteiro.</em>
              </h2>
            </div>
            <p className="practice-lead reveal">Cada questão pede escuta, critério e uma condução responsável.</p>
          </div>
          <div className="practice-grid">
            {practiceAreas.map((area) => {
              const Icon = area.icon;
              return (
                <article key={area.index} className="practice-card">
                  <div className="practice-card-top">
                    <span className="practice-index">{area.index}</span>
                    <Icon className="practice-icon" size={28} strokeWidth={1.15} />
                  </div>
                  <div className="practice-card-bottom">
                    <h3>{area.title}</h3>
                    <p>{area.description}</p>
                    <span className="card-arrow" aria-hidden="true">
                      <ArrowUpRight size={17} strokeWidth={1.4} />
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section id="quem-sou-eu" className="section personal-section section-reveal" aria-labelledby="personal-title">
          <div className="personal-backdrop" aria-hidden="true" />
          <div className="personal-header reveal">
            <div className="section-index">04 <span>/</span> QUEM SOU EU?</div>
            <span className="eyebrow">Uma presença à frente da prática</span>
          </div>
          <div className="personal-layout">
            <div className="personal-copy">
              <h2 id="personal-title" className="display-title reveal">
                Uederson <em>Duarte.</em>
              </h2>
              <p className="personal-lead reveal">Uma condução próxima, responsável e atenta ao que realmente está em jogo.</p>
              <div className="personal-record reveal">
                <span className="record-label">Registro profissional</span>
                <strong>OAB/SP 478.423</strong>
              </div>
              <p className="personal-note reveal">Uma conversa clara é o primeiro passo para entender o caminho.</p>
            </div>
            <figure className="personal-photo reveal">
              <div className="personal-photo-window">
                <img className="parallax-image" src={ASSETS.quietArchitecture} alt="Arquitetura em luz suave, imagem de apoio editorial" />
                <span className="photo-caption">Imagem de apoio editorial</span>
              </div>
              <span className="personal-mark">UD</span>
            </figure>
          </div>
        </section>

        <section id="atendimento" className="cta-section section-reveal" aria-labelledby="cta-title">
          <div className="cta-rule reveal" />
          <div className="cta-copy">
            <span className="section-index reveal">05 <span>/</span> ATENDIMENTO</span>
            <h2 id="cta-title" className="display-title reveal">
              O próximo passo <em>começa aqui.</em>
            </h2>
          </div>
          <div className="cta-action reveal">
            <p>Conte, com clareza, o que está em jogo.</p>
            <a className="button button-gold" href="https://wa.me/5517991625203" target="_blank" rel="noreferrer">
              Falar pelo WhatsApp <ArrowUpRight size={16} strokeWidth={1.5} />
            </a>
          </div>
        </section>

        <section id="contato" className="section contact-section section-reveal" aria-labelledby="contact-title">
          <div className="section-index reveal">06 <span>/</span> CONTATO</div>
          <div className="contact-grid">
            <div className="contact-heading">
              <span className="eyebrow reveal">Vamos conversar</span>
              <h2 id="contact-title" className="display-title reveal">
                Advocacia <em>Duarte.</em>
              </h2>
              <p className="contact-intro reveal">Um canal direto para iniciar a conversa.</p>
            </div>
            <div className="contact-details">
              <div className="contact-person reveal">
                <strong>Dr. Uederson Duarte</strong>
                <span>OAB/SP 478.423</span>
              </div>
              <div className="contact-list">
                <a className="contact-item reveal" href="https://www.google.com/maps/search/?api=1&query=Av.+Brigadeiro+Faria+Lima%2C+5206+-+Sl+4%2C+S%C3%A3o+Jos%C3%A9+do+Rio+Preto+-+SP" target="_blank" rel="noreferrer">
                  <MapPin size={18} strokeWidth={1.25} />
                  <span>Av. Brigadeiro Faria Lima, 5206 - Sl 4<br />São José do Rio Preto - SP</span>
                  <ArrowUpRight size={15} strokeWidth={1.3} />
                </a>
                <a className="contact-item reveal" href="https://wa.me/5517991625203" target="_blank" rel="noreferrer">
                  <span className="contact-symbol">W</span>
                  <span>WhatsApp<br />(17) 99162-5203</span>
                  <ArrowUpRight size={15} strokeWidth={1.3} />
                </a>
                <a className="contact-item reveal" href="mailto:advocaciaumduarte@gmail.com">
                  <Mail size={18} strokeWidth={1.25} />
                  <span>E-mail<br />advocaciaumduarte@gmail.com</span>
                  <ArrowUpRight size={15} strokeWidth={1.3} />
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <a href="#inicio" className="footer-brand" onClick={(event) => goToAnchor(event, "#inicio")}>
          <img className="brand-mark" src={ASSETS.mark} alt="" />
          <span className="brand-name">
            <span>ADVOCACIA</span>
            <strong>DUARTE</strong>
          </span>
        </a>
        <div className="footer-center">© {new Date().getFullYear()} Advocacia Duarte</div>
        <div className="footer-links">
          <a href="mailto:advocaciaumduarte@gmail.com" aria-label="Enviar e-mail">
            <Mail size={16} strokeWidth={1.3} />
          </a>
          <a href="https://www.instagram.com/" target="_blank" rel="noreferrer" aria-label="Instagram">
            <Instagram size={16} strokeWidth={1.3} />
          </a>
          <a href="#inicio" onClick={(event) => goToAnchor(event, "#inicio")} aria-label="Voltar ao topo">
            <ArrowUpRight size={16} strokeWidth={1.3} />
          </a>
        </div>
      </footer>
    </div>
  );
}

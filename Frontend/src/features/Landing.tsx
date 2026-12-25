import { Link } from "react-router-dom";
import { Art } from "../art/Art";
import { GardenBackdrop } from "../art/GardenBackdrop";
import { Brand, Btn, I } from "../components/ui";
import { classes } from "../curriculum/classes";
import { boardNames } from "../data/catalog";
import { Welcome } from "./Welcome";

const activities = [
  {
    id: "stories",
    tag: "tag-a",
    icon: "book-half",
    name: "Story time",
    description:
      "Follow an illustrated story page by page. Read along with Momo or listen at your own pace.",
  },
  {
    id: "playground",
    tag: "tag-b",
    icon: "lightbulb-fill",
    name: "Visual lab",
    description:
      "Try a hands-on activity in the visual playground and see what changes as you explore.",
  },
  {
    id: "quiz",
    tag: "tag-c",
    icon: "patch-check-fill",
    name: "Quiz time",
    description:
      "Answer a few questions, discover why each answer works and collect parts for your castle.",
  },
];

const faq = [
  [
    "Which classes and boards are available?",
    "Little Explorers covers LKG, UKG and Classes 1 to 5. Choose " +
      boardNames.join(" or ") +
      " during signup.",
  ],
  [
    "Can I try a lesson before I sign up?",
    "Yes. Select Log in and choose a demo student to explore their learning village.",
  ],
  [
    "How do I return to my class?",
    "Log in with the same profile in this browser. Your class and progress are saved here on this device.",
  ],
];

function Header() {
  return (
    <header className="public-header">
      <div className="wrap nav-wrap">
        <Brand />
        <nav aria-label="Main navigation" className="public-nav">
          <a href="#worlds">
            Classes <I n="chevron-down" size={11} />
          </a>
          <a href="#activities">Activities</a>
          <a href="#faq">FAQs</a>
        </nav>
        <div className="nav-right">
          <Link className="login" to="/signin">
            Log in
          </Link>
          <Btn to="/register">
            Sign up <I n="arrow-right" />
          </Btn>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero">
      <div className="starlight" aria-hidden="true">
        {Array.from({ length: 56 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 73.63) % 100) + "%",
              top: ((i * i * 13.4 + 17) % 99) + "%",
              animationDelay: -(i % 13) * 0.44 + "s",
            }}
          />
        ))}
      </div>
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <div className="hero-tag">
            <I n="stars" /> LKG TO CLASS 5
          </div>
          <h1>
            Learning is an
            <br />
            <em>adventure.</em>
          </h1>
          <p>
            Read a story with Momo, explore the visual playground and build a
            castle as you learn.
          </p>
          <div className="actions">
            <Btn to="/register">
              Start learning <I n="arrow-right" />
            </Btn>
            <Btn secondary to="/signin">
              Log in
            </Btn>
          </div>
          <Welcome />
          <div className="hero-meta">
            <I n="journal-check" /> {boardNames[0]} <span /> {boardNames[1]}
          </div>
        </div>
        <div className="hero-art">
          <GardenBackdrop />
          <Art
            kind="island"
            label="An illustrated island with a forest treehouse, waterfall and hilltop observatory"
          />
          {activities.map(({ id, tag, icon, name }) => (
            <a key={id} className={"map-tag " + tag} href={"#" + id}>
              <I n={icon} /> {name}
            </a>
          ))}
          <div className="map-caption">
            <I n="hand-index-thumb" /> Tap a label to explore an activity
          </div>
        </div>
      </div>
    </section>
  );
}

function Classes() {
  return (
    <section className="wrap class-picker" id="worlds">
      <Art kind="explorers" label="Momo waving in the garden" />
      <div>
        <div className="kicker">
          <span className="dash" /> LITTLE EXPLORERS
        </div>
        <h2>
          Choose your class<span className="gold">.</span>
        </h2>
        <p>Pick a class to start signing up. You can change it during setup.</p>
        <div className="class-links">
          {classes.map(({ id, displayName }) => (
            <Link key={id} to={"/register?class=" + id} className="chip">
              {displayName} <I n="arrow-up-right" />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Landing() {
  return (
    <div className="public">
      <Header />
      <main id="main">
        <Hero />
        <Classes />
        <section className="wrap public-section" id="activities">
          <div className="kicker">
            <span className="dash" /> IN THE LEARNING VILLAGE
          </div>
          <h2>More ways to understand.</h2>
          <div className="three-grid">
            {activities.map(({ id, icon, name, description }) => (
              <article className="feature" key={id} id={id} tabIndex={-1}>
                <I n={icon} />
                <h3>{name}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
          <div className="actions">
            <Btn to="/register">
              Sign up <I n="arrow-right" />
            </Btn>
            <Btn secondary to="/signin">
              Log in or try a demo
            </Btn>
          </div>
        </section>
        <section className="wrap public-section faq" id="faq">
          <h2>Common questions</h2>
          {faq.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
      </main>
      <footer className="wrap">
        <Brand />
        <a href="#worlds">Classes</a>
        <a href="#activities">Activities</a>
        <a href="#faq">FAQs</a>
        <Link to="/signin">Log in</Link>
        <Link to="/register">Sign up</Link>
      </footer>
    </div>
  );
}

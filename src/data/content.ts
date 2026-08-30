export const RESUME_LINK = "https://drive.google.com/file/d/1Tl-Rk3PzGutTMBqUW4pap3Og_XXCxw2E/view?usp=sharing";

export const heroContent = {
  greeting: "Hi, my name is",
  name: "Alan Khalili",
  emoji: "👋",
  intro: "Recently joined Capital One as a SWE!",
  highlight: "Always down to talk over coffee, so reach out!",
  callToAction: "Always on the lookout for new, exciting opportunities! Feel free to",
  linkText: "reach out",
};

export const ASSETS = {
  marqueeBannerPng: "https://2tbvn4haj0.ufs.sh/f/jTupBFNKiwOdYQmj72MQnJx6waY0mdLOvijU4ZgC9fyrzhDB",
  noiseLight: "https://2tbvn4haj0.ufs.sh/f/jTupBFNKiwOdIOeZYna9fZUb5QXuMdGaP9yYqsJ6mljEhpAI",
};

export interface ExperienceItem {
  id: string;
  imageSrc: string;
  imageAlt: string;
  title: string;
  period?: string;
  location?: string;
  description: string;
  link: string;
}

export interface ProjectItem {
  id: string;
  imageSrc: string;
  imageAlt: string;
  title: string;
  description: string;
  link: string;
  githubLink?: string;
}

export const experiences: ExperienceItem[] = [
  {
    id: "capital-one-tdp",
    imageSrc: "https://2tbvn4haj0.ufs.sh/f/jTupBFNKiwOd65vcOILQmr3nSqMDtoYa2EBW9uscCxpfXk8U",
    imageAlt: "Capital One wordmark placeholder",
    title: "Software Engineer, Capital One (TDP)",
    period: "Aug 2026 — Present",
    location: "Plano, TX",
    description:
      "Building backend authentication for identity document verification with Java, Spring Boot, and AWS.",
    link: "https://www.capitalone.com/",
  },
  {
    id: "walmart-intern",
    imageSrc:
      "https://2tbvn4haj0.ufs.sh/f/jTupBFNKiwOdbyPUSsW8K4koVYbBQRTlniSfmwzOyZ37FEht",
    imageAlt: "Walmart logo",
    title: "Software Engineer Intern, Walmart",
    period: "May 2025 — Aug 2025",
    location: "Bentonville, AR",
    description:
      "Built a distributed XGBoost pipeline that automates 10K+ monthly claims at 90% accuracy.",
    link: "https://walmart.com/",
  },
  {
    id: "hack4impact-director",
    imageSrc:
      "https://2tbvn4haj0.ufs.sh/f/jTupBFNKiwOdi4mlgNTk8Jzg2tHIWo7UcKfeSRpLaDwkvBGx",
    imageAlt: "Hack4Impact logo",
    title: "Director of Talent Development, Hack4Impact",
    period: "Aug 2025 — May 2026",
    location: "Knoxville, TN",
    description:
      "Led and mentored 30+ developers through weekly workshops on Git, APIs, React, and agile.",
    link: "https://utk.hack4impact.org/",
  },
  {
    id: "hack4impact-engineer",
    imageSrc:
      "https://2tbvn4haj0.ufs.sh/f/jTupBFNKiwOdi4mlgNTk8Jzg2tHIWo7UcKfeSRpLaDwkvBGx",
    imageAlt: "Hack4Impact logo",
    title: "Software Engineer (Volunteer), Hack4Impact",
    period: "Aug 2023 — May 2026",
    location: "Knoxville, TN",
    description:
      "Shipped web platforms in Next.js and TypeScript for four nonprofits: Persevere, St. Christopher's, Rigs Without Cigs, and Mission of Hope.",
    link: "https://utk.hack4impact.org/",
  },
  {
    id: "utk-research",
    imageSrc:
      "https://2tbvn4haj0.ufs.sh/f/jTupBFNKiwOdqIcvNI3oG3Dmfe0pcas4OESBkTqy7ZlQbtPd",
    imageAlt: "University of Tennessee logo",
    title: "Research Intern, University of Tennessee",
    location: "Knoxville, TN",
    description:
      "Trained computer vision algorithms for shooter identification and tracking.",
    link: "https://www.utk.edu/",
  },
];

export const projects: ProjectItem[] = [
  {
    id: "geekhack-reimagined",
    imageSrc:
      "https://2tbvn4haj0.ufs.sh/f/jTupBFNKiwOdEASBfigjC0lcn14ZKXYTafLu3g6RbB8oJyDH",
    imageAlt: "Geekhack Logo",
    title: "Geekhack, Reimagined",
    description:
      "Modernized a legacy forum of 100K+ posts, cutting page loads 40% with a React frontend and a Golang backend.",
    link: "https://geekhack.org/",
    githubLink: "https://github.com/AlanKha/GeekHack-Reimagined",
  },
  {
    id: "st-christophers-fund",
    imageSrc:
      "https://2tbvn4haj0.ufs.sh/f/jTupBFNKiwOdcRbej9Xly7KdRxX4tiC2wkPnsvJcS9ZEzoWI",
    imageAlt: "St. Christopher's Fund logo",
    title: "St. Christopher Truckers Relief Fund",
    description:
      "Built a health tracking platform for truck drivers that drove a 60% increase in user engagement.",
    link: "https://truckersfund.org/",
    githubLink: "https://github.com/hack4impact-utk/st-christophers-fund",
  },
  {
    id: "mission-of-hope",
    imageSrc:
      "https://2tbvn4haj0.ufs.sh/f/jTupBFNKiwOdpVTH5hPNpbdSjuwPJhY9exT1OlBkRgZUmKQy",
    imageAlt: "Donation Box Gif",
    title: "Donation Management System",
    description:
      "Delivered an inventory system tracking 5,000+ items for a donation center serving families in Rural Appalachia.",
    link: "https://missionofhope.org/",
    githubLink: "https://github.com/hack4impact-utk/mission-of-hope",
  },
];

export const musicContent = {
  title: "My Café",
  description: "A collection of songs that I've been listening to recently.",
  playlistUrl: "https://open.spotify.com/embed/playlist/37i9dQZEVXdenIm3AHUCwI?utm_source=generator",
};

export const menuItems = [
  { href: "#Experience", text: "Experience" },
  { href: "#Projects", text: "Projects" },
  { href: "#Contact", text: "Contact" },
  {
    href: RESUME_LINK,
    text: "Resume",
    isExternal: true,
  },
];

export const footerLinks = [
  {
    href: "https://linkedin.com/in/alankhalili",
    text: "LinkedIn",
  },
  {
    href: "mailto:khalilialan@gmail.com",
    text: "Email",
  },
  {
    href: "https://github.com/alankha",
    text: "GitHub",
  },
  {
    href: "https://www.instagram.com/alan_khalili/",
    text: "Instagram",
  },
];

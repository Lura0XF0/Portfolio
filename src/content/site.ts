// Source unique des infos du site. Uniquement les faits du § 4 du document de conception,
// corrigés par le CV de Maxime (12/12/2026) pour Kapix et la formation. Rien d'autre.

export const SECTION_IDS = ['accueil', 'experience', 'formation', 'competences', 'projets', 'contact', 'coordonnees'] as const;
export type SectionId = (typeof SECTION_IDS)[number];
export type Side = 'left' | 'right' | 'center';
export interface SectionMeta { id: SectionId; menuLabel: string; side: Side; summary?: string }

// Five categories, each with its decor; the last stop, « coordonnees », is Contact's page opened on
// the workstation's screen (reached from Contact, not listed in the table of contents).
export const SECTIONS: SectionMeta[] = [
  { id: 'accueil', menuLabel: 'Accueil', side: 'center' },
  { id: 'experience', menuLabel: 'Expérience', side: 'center',
    summary: 'Ce que j’ai fait en entreprise : chez Akelion, en alternance, et chez Kapix, en stage.' },
  { id: 'formation', menuLabel: 'Formation', side: 'center',
    summary: 'Mastère 2 Expert Cybersécurité à Ynov Toulouse, en alternance.' },
  { id: 'competences', menuLabel: 'Compétences', side: 'center',
    summary: 'Sécurité réseau, supervision, systèmes, identités et développement.' },
  { id: 'projets', menuLabel: 'Projets', side: 'center',
    summary: 'Mes projets personnels : un serveur Proxmox depuis six ans, et ma propre IA, en cours.' },
  { id: 'contact', menuLabel: 'Contact', side: 'center', summary: 'Pour un poste ou une question sur mon parcours, écrivez-moi.' },
  { id: 'coordonnees', menuLabel: 'Coordonnées', side: 'center' },
];

/** The sections listed in the table of contents (top right): the five categories. */
export const TOC = SECTIONS.slice(1, 6);

export const PERSON = {
  name: 'Maxime Lubrano',
  role: 'Responsable des systèmes et de la sécurité informatique chez Akelion, en alternance.',
  study: 'Étudiant en Mastère Expert Cybersécurité à Ynov Toulouse.',
  domains: ['Infrastructure', 'Sécurité réseau', 'Postes et identités', 'Développement full stack'],
};

/** L'e-mail en deux moitiés : il n'apparaît jamais en clair dans le HTML. */
export const EMAIL = { user: 'maxime.lubrano', reversedDomain: 'rf.liamtoh' };

export const LINKS = {
  linkedin: 'https://www.linkedin.com/in/maxime-lubrano-66b828263/',
  github: 'https://github.com/Lura0XF0',
  cv: '/cv.pdf',
};

export interface Experience { title: string; context?: string; points: string[] }
export interface ToolGroup { label: string; items: string[] }

export const AKELION = {
  role: 'Responsable des systèmes informatiques et de la sécurité informatique, en alternance.',
  points: [
    "Infrastructure montée de A à Z, avec un pare-feu OPNsense et des serveurs et du stockage Synology.",
    'Réseau segmenté.',
    "Entra ID configuré de zéro, et tous les PC de l'entreprise reliés à Intune.",
    'Toutes les règles de sécurité Intune décidées et mises en place.',
  ],
  erp: {
    title: "L'ERP propriétaire d'Akelion",
    context: 'En cours',
    points: ['Architecte logiciel, chef de projet et développeur full stack.'],
  } satisfies Experience,
  tools: { label: 'Développement', items: ['Bash', 'Go', 'JavaScript', 'C', 'full stack'] } satisfies ToolGroup,
};

export const FORMATION: Experience[] = [
  {
    title: 'Mastère 2 Expert Cybersécurité, Ynov Toulouse',
    context: 'En alternance chez Akelion. Cursus commencé par le Bachelor Cybersécurité.',
    points: ['Sécurité des systèmes, pentest, cryptographie, gouvernance SMSI, DevSecOps.'],
  },
];
export const LANGUAGES = ['Français, langue maternelle', 'Anglais, niveau B2'];

export const SECURITE = {
  intro: 'Chez Akelion : mise en place du pare-feu OPNsense et segmentation du réseau.',
  tools: [
    { label: 'Sécurité réseau', items: ['OPNsense', 'pfSense', 'Suricata', 'Fail2ban', 'ufw', 'segmentation VLAN'] },
    { label: 'Supervision et analyse', items: ['Wazuh', 'Wireshark', 'Splunk', 'Nessus', 'OpenVAS'] },
  ] satisfies ToolGroup[],
};

export const INFRA = {
  experiences: [
    {
      title: 'Akelion',
      context: 'Alternance',
      points: ["Serveurs et stockage Synology, dans l'infrastructure montée de A à Z."],
    },
    {
      title: 'Kapix, stage d’administration Linux et DevOps',
      context: "Juillet à août 2023, Montpellier. Start-up d'outils no-code.",
      points: [
        'Reverse proxy Nginx avec répartition de charge multi-backend, CORS et protection DDoS.',
        'Certificats HTTPS, GeoIP et règles de sécurité sur les serveurs de préproduction.',
        'Clusters Kubernetes prêts pour la production sur DigitalOcean et Scaleway.',
        'Répartition de charge de base de données avec Pgpool-II.',
        'Livrables : un tutoriel, une vidéo sur Nginx, un rapport de recommandations.',
      ],
    },
  ] satisfies Experience[],
  tools: { label: 'Systèmes et infrastructure', items: ['Linux', 'Docker', 'Nginx', 'Kubernetes', 'Active Directory', 'Synology'] } satisfies ToolGroup,
};

export const POSTES = {
  points: [
    'Chez Akelion : Entra ID configuré de zéro et tous les PC reliés à Intune.',
    'Toutes les règles de sécurité Intune décidées et mises en place.',
    'Chez Kapix : intégration de Keycloak (IAM).',
  ],
  tools: { label: 'Identités et postes', items: ['Entra ID', 'Intune', 'Active Directory', 'Keycloak'] } satisfies ToolGroup,
};

/** Expérience: the companies, each with a short description, and everything done there. */
/** `logo`: the company's own mark, made transparent for the dark background (public/logos). */
export interface Company { id: string; name: string; logo: string; brief: string; role: string; period?: string; work: Experience[] }
export const COMPANIES: Company[] = [
  {
    id: 'akelion', name: 'Akelion', logo: '/logos/akelion.png',
    brief: 'Mon alternance : responsable des systèmes et de la sécurité informatique.',
    role: AKELION.role,
    work: [
      { title: "L'infrastructure, montée de A à Z", points: [
        'Pare-feu OPNsense et segmentation du réseau.',
        'Serveurs et stockage Synology.',
      ] },
      { title: 'Identités et postes de travail', points: [
        "Entra ID configuré de zéro, et tous les PC de l'entreprise reliés à Intune.",
        'Toutes les règles de sécurité Intune décidées et mises en place.',
      ] },
      AKELION.erp,
    ],
  },
  {
    id: 'kapix', name: 'Kapix', logo: '/logos/kapix.png',
    brief: "Start-up d'outils no-code, à Montpellier.",
    role: 'Stage d’administration Linux et DevOps.', period: 'Juillet à août 2023',
    work: [
      { title: 'Ce que j’y ai fait', points: [
        ...INFRA.experiences[1].points.slice(0, 4),
        'Intégration de Keycloak (IAM).',
        INFRA.experiences[1].points[4],
      ] },
    ],
  },
];

/** Projets: the personal projects (Maxime's own words, 14/12/2026). */
export const PROJETS: Experience[] = [
  {
    title: 'Mon serveur Proxmox',
    context: 'Depuis six ans',
    points: [
      'Un pare-feu OPNsense et AdGuard, que je gère moi-même.',
    ],
  },
  {
    title: 'Ma propre IA',
    context: 'En cours',
    points: [
      'Je crée ma propre IA pour me former à l’intelligence artificielle.',
      'Pour moi, l’IA et la cybersécurité sont aujourd’hui deux sujets indissociables.',
    ],
  },
];

/** Compétences: every tool, by field. */
export const COMPETENCES: ToolGroup[] = [...SECURITE.tools, INFRA.tools, POSTES.tools, AKELION.tools];

export const CONTACT = {
  sentence: 'Pour un poste ou une question sur mon parcours, écrivez-moi.',
};

export const META = {
  title: 'Maxime Lubrano, systèmes, sécurité et infrastructure',
  description:
    'Maxime Lubrano, responsable des systèmes et de la sécurité informatique chez Akelion en alternance, étudiant en Mastère Expert Cybersécurité à Ynov Toulouse.',
  url: 'https://maximelubrano.fr',
};

/** Faits qui doivent figurer dans le texte visible (vérifié par les tests). */
export const FACTS = [
  'OPNsense', 'Synology', 'Entra ID', 'Intune', 'ERP', 'Ynov Toulouse', 'Mastère', 'Bachelor Cybersécurité',
  '2023', 'B2', 'Kapix', 'Pgpool-II', 'Keycloak', 'DigitalOcean', 'Scaleway', 'Proxmox', 'AdGuard',
];

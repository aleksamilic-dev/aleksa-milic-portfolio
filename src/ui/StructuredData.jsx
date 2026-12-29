import { CERTIFICATIONS, CONTACT, EDUCATION, EXPERIENCE, HERO, SITE, SKILLS, SOCIALS } from '../data.js';

// schema.org profile for search engines, built from data.js so it can't drift
// from the page copy. It renders inside the app, so the prerender bakes it into
// docs/index.html along with the HUD. Google reads JSON-LD anywhere in the
// document, not just <head>.
//
// WebSite is what Google takes the site name in results from. ProfilePage +
// Person tie the page and the GitHub and LinkedIn profiles to one person,
// which matters with this many namesakes. The work history is there for the
// same reason. The headshot is both the Person's image and the page's
// primaryImageOfPage: Google's way of saying which picture stands for the
// page in Search, without touching og:image (the social share card, which has
// no face on it).
const person = { '@id': `${SITE.url}#person` };
const website = { '@id': `${SITE.url}#website` };
const photo = { '@id': `${SITE.url}#photo` };
const photoUrl = new URL(HERO.photo.src, SITE.url).href;

const current = EXPERIENCE.find((x) => x.period.endsWith('Present'));
const schools = [...new Set(EDUCATION.map((e) => e.org))];
const [locality, country] = HERO.location.split(', ');

// "Jun 2024" the way schema.org wants it, "2024-06". Nothing for "Present", so
// the current job has no end date.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function isoMonth(text) {
  const [month, year] = text.split(' ');
  const n = MONTHS.indexOf(month) + 1;
  return n ? `${year}-${String(n).padStart(2, '0')}` : undefined;
}

// An employer, with the job held there. The dates belong to neither the
// employer nor the person, so schema.org puts a Role between the two.
// "Ingsoftware / ASML" is employer / client, and the employer is the org.
function employer({ org, role, period }) {
  const [startDate, endDate] = period.split(' – ').map(isoMonth);
  return {
    '@type': 'Organization',
    name: org.split(' / ')[0],
    member: { '@type': 'OrganizationRole', roleName: role, startDate, endDate, member: person },
  };
}

const GRAPH = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      ...website,
      url: SITE.url,
      name: HERO.name,
      inLanguage: 'en',
      about: person,
    },
    {
      '@type': 'ProfilePage',
      '@id': `${SITE.url}#profile`,
      url: SITE.url,
      name: `${HERO.name} · ${HERO.role}`,
      dateModified: SITE.updated,
      isPartOf: website,
      mainEntity: person,
      primaryImageOfPage: photo,
    },
    {
      '@type': 'ImageObject',
      ...photo,
      url: photoUrl,
      contentUrl: photoUrl,
      width: HERO.photo.width,
      height: HERO.photo.height,
      caption: `${HERO.name}, ${HERO.role}`,
    },
    {
      '@type': 'Person',
      ...person,
      name: HERO.name,
      alternateName: SITE.alternateNames,
      url: SITE.url,
      image: photo,
      jobTitle: HERO.role,
      description: SITE.summary,
      email: `mailto:${CONTACT.email}`,
      address: { '@type': 'PostalAddress', addressLocality: locality, addressCountry: country },
      ...(current && { worksFor: employer(current) }),
      // schema.org counts past employers here along with the schools.
      alumniOf: [
        ...schools.map((name) => ({ '@type': 'CollegeOrUniversity', name })),
        ...EXPERIENCE.filter((x) => x !== current).map(employer),
      ],
      hasCredential: [
        ...EDUCATION.map((e) => ({
          '@type': 'EducationalOccupationalCredential',
          name: e.degree,
          credentialCategory: 'degree',
          recognizedBy: { '@type': 'CollegeOrUniversity', name: e.org },
        })),
        ...CERTIFICATIONS.map((c) => ({
          '@type': 'EducationalOccupationalCredential',
          name: c.name,
          credentialCategory: 'certification',
          url: c.href,
          recognizedBy: { '@type': 'Organization', name: c.issuer },
        })),
      ],
      knowsAbout: [...SITE.topics, ...SKILLS.flatMap((g) => g.items)],
      sameAs: SOCIALS.map((s) => s.href).filter((h) => h.startsWith('http')),
    },
  ],
};

// `<` escaped so no string in the data can close the script tag early.
const JSON_LD = JSON.stringify(GRAPH).replace(/</g, '\\u003c');

export default function StructuredData() {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />;
}

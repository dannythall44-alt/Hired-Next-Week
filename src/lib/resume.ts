/**
 * Simple text-based resume parser.
 * Extracts: years of experience, skills, job titles, location.
 *
 * For PDF uploads, we extract the raw text first (via a simple approach).
 * In production, this would use a proper PDF parsing library.
 */

export interface ParsedResume {
  experience_years: number;
  skills: string[];
  title: string;
  location: string;
  raw: string;
}

/**
 * Known skill keywords to look for in resume text.
 */
const KNOWN_SKILLS = [
  // Languages
  "JavaScript", "TypeScript", "Python", "Java", "Go", "Rust", "C#", "C++", "Ruby",
  "PHP", "Swift", "Kotlin", "SQL", "HTML", "CSS", "Scala", "R", "Dart",
  // Frontend
  "React", "Angular", "Vue", "Svelte", "Next.js", "Nuxt", "Gatsby", "Redux",
  "Tailwind CSS", "Bootstrap", "Material UI", "jQuery", "Webpack", "Vite",
  // Backend
  "Node.js", "Express", "Django", "Flask", "FastAPI", "Spring Boot", "Laravel",
  "Rails", "ASP.NET", "GraphQL", "REST", "gRPC", "Kafka", "RabbitMQ",
  // Mobile
  "React Native", "Flutter", "iOS", "Android", "Xcode", "SwiftUI", "UIKit",
  // Cloud & DevOps
  "AWS", "Azure", "GCP", "Docker", "Kubernetes", "Terraform", "CI/CD",
  "Jenkins", "GitHub Actions", "Linux", "Nginx", "Helm",
  // Data
  "PostgreSQL", "MySQL", "MongoDB", "Redis", "Elasticsearch", "DynamoDB",
  "Snowflake", "BigQuery", "Spark", "Hadoop", "Airflow",
  // AI/ML
  "Machine Learning", "Deep Learning", "TensorFlow", "PyTorch", "NLP",
  "Computer Vision", "Pandas", "NumPy", "Scikit-learn",
  // Other
  "Git", "Agile", "Scrum", "JIRA", "Figma", "Microservices", "API",
  "Unit Testing", "TDD", "System Design", "Data Analysis", "Product Management",
  "Project Management", "Team Leadership", "Mentoring",
];

/**
 * Common job title patterns.
 */
const TITLE_PATTERNS = [
  /(?:senior|lead|principal|staff)\s+(?:software\s+)?(?:engineer|developer|architect)/i,
  /(?:junior|associate)\s+(?:software\s+)?(?:engineer|developer)/i,
  /(?:full.?stack|front.?end|back.?end|backend|frontend)\s+(?:engineer|developer)/i,
  /(?:software|web|mobile|devops|cloud|data|security)\s+(?:engineer|developer|architect)/i,
  /(?:product|project|engineering)\s+manager/i,
  /(?:data\s+)?(?:scientist|analyst|engineer)/i,
  /(?:ux|ui)\s+(?:designer|developer|engineer)/i,
  /(?:qa|test|quality)\s+(?:engineer|analyst)/i,
  /(?:technical\s+)?writer/i,
];

/**
 * Try to parse a resume from raw text.
 */
export function parseResumeText(text: string): ParsedResume {
  const normalized = text.toLowerCase();

  // Extract experience years
  const experienceYears = extractExperienceYears(text, normalized);

  // Extract skills
  const skills = extractSkills(text);

  // Extract title
  const title = extractTitle(text);

  // Extract location
  const location = extractLocation(text);

  return {
    experience_years: experienceYears,
    skills,
    title,
    location,
    raw: text.slice(0, 5000), // keep first 5k chars
  };
}

/**
 * Parse a resume from a PDF buffer (basic text extraction).
 * Uses a simple approach to extract readable text from PDF binary.
 */
export function parseResumePDF(_buffer: ArrayBuffer): ParsedResume {
  // For now, decode as text and try to extract readable content
  const decoder = new TextDecoder("utf-8", { fatal: false });
  const text = decoder.decode(_buffer);

  // Try to find text between stream/endstream markers or just grab readable portions
  const readable = extractReadableFromPDF(text);

  if (readable.length < 50) {
    // If buffer is small or couldn't extract, return default
    return {
      experience_years: 0,
      skills: [],
      title: "",
      location: "",
      raw: readable,
    };
  }

  return parseResumeText(readable);
}

function extractReadableFromPDF(raw: string): string {
  // Try to extract text between BT/ET markers (PDF text objects)
  const btMatches = raw.match(/BT[\s\S]*?ET/g);
  if (btMatches && btMatches.length > 0) {
    const texts: string[] = [];
    for (const block of btMatches) {
      // Extract text between parentheses in Tj/TJ operators
      const tjMatches = block.match(/\(([^)]*)\)\s*Tj/g);
      if (tjMatches) {
        for (const m of tjMatches) {
          const textMatch = m.match(/\(([^)]*)\)/);
          if (textMatch && textMatch[1].trim()) {
            texts.push(textMatch[1]);
          }
        }
      }
    }
    if (texts.length > 0) return texts.join("\n");
  }

  // Fallback: filter readable ASCII
  return raw
    .split("")
    .filter((c) => {
      const code = c.charCodeAt(0);
      return (
        (code >= 32 && code < 127) || code === 10 || code === 13 || code === 9
      );
    })
    .join("")
    .replace(/\s{3,}/g, "\n")
    .slice(0, 10000);
}

function extractExperienceYears(text: string, normalized: string): number {
  // Pattern 1: "X years of experience"
  const yearsMatch = normalized.match(
    /(\d+)\+?\s*(?:years?|yrs?)(?:\s+of)?\s*(?:of\s+)?experience/
  );
  if (yearsMatch) return parseInt(yearsMatch[1], 10);

  // Pattern 2: "X+ years"
  const yearsSimple = normalized.match(/(\d+)\+?\s*years?/);
  if (yearsSimple) return parseInt(yearsSimple[1], 10);

  // Pattern 3: Look for date ranges like "2015-2020" or "2015 - Present"
  const dateRanges = text.match(/(\d{4})\s*[-–—]\s*(?:(\d{4})|present|now)/gi);
  if (dateRanges) {
    let totalYears = 0;
    for (const range of dateRanges) {
      const nums = range.match(/(\d{4})/g);
      if (nums && nums.length >= 2) {
        totalYears += parseInt(nums[1], 10) - parseInt(nums[0], 10);
      } else if (nums && nums.length === 1) {
        totalYears += new Date().getFullYear() - parseInt(nums[0], 10);
      }
    }
    if (totalYears > 0) return totalYears;
  }

  return 0;
}

function extractSkills(text: string): string[] {
  const skills = new Set<string>();
  const lower = text.toLowerCase();

  for (const skill of KNOWN_SKILLS) {
    if (lower.includes(skill.toLowerCase())) {
      skills.add(skill);
    }
  }

  return Array.from(skills);
}

function extractTitle(text: string): string {
  for (const pattern of TITLE_PATTERNS) {
    const match = text.match(pattern);
    if (match) return match[0].trim();
  }

  // Fallback: look for "title:" or "position:" or first line
  const titleLine = text.match(
    /(?:title|position|role)\s*[:|-]\s*(.+)/i
  );
  if (titleLine) return titleLine[1].trim();

  // First non-empty line that looks like a title
  const lines = text.split("\n").filter((l) => l.trim().length > 0);
  for (const line of lines.slice(0, 5)) {
    const trimmed = line.trim();
    if (
      trimmed.length > 3 &&
      trimmed.length < 60 &&
      /^[A-Za-z]/.test(trimmed) &&
      !trimmed.includes("@") &&
      !trimmed.includes("http") &&
      !/^\d/.test(trimmed)
    ) {
      return trimmed;
    }
  }

  return "";
}

function extractLocation(text: string): string {
  // Common location patterns
  const locationMatch = text.match(
    /(?:location|based in|city)[\s:]*([A-Za-z\s,.]+?)(?:\n|,|\s{2,}|$)/i
  );
  if (locationMatch) return locationMatch[1].trim();

  // Look for "City, ST" pattern
  const cityState = text.match(
    /([A-Z][a-z]+(?:\s[A-Z][a-z]+)*),\s*[A-Z]{2}/
  );
  if (cityState) return cityState[0];

  // Look for "Remote"
  if (/\bremote\b/i.test(text)) return "Remote";

  return "";
}

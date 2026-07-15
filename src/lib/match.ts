/**
 * Match scoring algorithm for jobs vs. user resume.
 *
 * Weighted components:
 * - Skills overlap: 40%
 * - Experience level match: 30% (within ±2 years)
 * - Title keyword match: 20%
 * - Location match: 10%
 */

export interface JobData {
  id: string;
  title: string;
  company: string;
  description: string;
  location: string;
  experience_required: number;
  skills: string[];
  posted_date: string;
  source_url: string;
}

export interface ResumeProfile {
  experience_years: number;
  skills: string[];
  title: string;
  location?: string;
}

export interface MatchResult {
  job: JobData;
  score: number;
  breakdown: {
    skillsScore: number;
    experienceScore: number;
    titleScore: number;
    locationScore: number;
  };
}

export function computeMatch(job: JobData, resume: ResumeProfile): MatchResult {
  const skillsScore = computeSkillsScore(job.skills, resume.skills);
  const experienceScore = computeExperienceScore(
    job.experience_required,
    resume.experience_years
  );
  const titleScore = computeTitleScore(job.title, resume.title);
  const locationScore = computeLocationScore(
    job.location,
    resume.location || ""
  );

  const score = Math.round(
    skillsScore * 40 + experienceScore * 30 + titleScore * 20 + locationScore * 10
  );

  return {
    job,
    score,
    breakdown: {
      skillsScore: Math.round(skillsScore * 100),
      experienceScore: Math.round(experienceScore * 100),
      titleScore: Math.round(titleScore * 100),
      locationScore: Math.round(locationScore * 100),
    },
  };
}

/**
 * Skills overlap: Jaccard-like similarity between job skills and resume skills.
 * Returns 0-1 score.
 */
function computeSkillsScore(
  jobSkills: string[],
  resumeSkills: string[]
): number {
  if (jobSkills.length === 0) return 0.5; // no skills listed = neutral
  const jobSet = new Set(jobSkills.map((s) => s.toLowerCase().trim()));
  const resumeSet = new Set(resumeSkills.map((s) => s.toLowerCase().trim()));

  let overlap = 0;
  for (const skill of jobSet) {
    if (resumeSet.has(skill)) overlap++;
    else {
      // Partial match: check if resume has a related skill
      for (const rSkill of resumeSet) {
        if (rSkill.includes(skill) || skill.includes(rSkill)) {
          overlap += 0.5;
          break;
        }
      }
    }
  }

  return Math.min(1, overlap / jobSet.size);
}

/**
 * Experience match: how close the user's experience is to what the job requires.
 * ±2 years is a perfect match; tapering off beyond that.
 * Returns 0-1.
 */
function computeExperienceScore(
  required: number,
  actual: number
): number {
  if (required === 0) return 0.7; // no exp listed = decent match
  const diff = Math.abs(actual - required);
  if (diff <= 2) return 1.0;
  if (diff <= 4) return 0.7;
  if (diff <= 6) return 0.4;
  return 0.1;
}

/**
 * Title keyword match: how well the job title overlaps with resume title.
 * Returns 0-1.
 */
function computeTitleScore(jobTitle: string, resumeTitle: string): number {
  if (!resumeTitle) return 0.3; // no title = neutral
  const jobWords = new Set(
    jobTitle.toLowerCase().split(/[\s,/]+/).filter((w) => w.length > 2)
  );
  const resumeWords = resumeTitle
    .toLowerCase()
    .split(/[\s,/]+/)
    .filter((w) => w.length > 2);

  if (jobWords.size === 0) return 0.5;

  let overlap = 0;
  for (const word of jobWords) {
    if (resumeWords.some((rw) => rw === word || rw.includes(word) || word.includes(rw))) {
      overlap++;
    }
  }

  return Math.min(1, overlap / jobWords.size);
}

/**
 * Location match: exact match = 1.0, same state = 0.7, remote/either = 0.5, different = 0.1
 * Returns 0-1.
 */
function computeLocationScore(
  jobLocation: string,
  resumeLocation: string
): number {
  const jl = jobLocation.toLowerCase().trim();
  const rl = resumeLocation.toLowerCase().trim();

  if (!rl || !jl) return 0.5; // no location info = neutral
  if (jl === "remote" || rl === "remote") return 0.5;
  if (jl === rl) return 1.0;

  // Check if same state/region (last part after comma)
  const jlParts = jl.split(",").map((p) => p.trim());
  const rlParts = rl.split(",").map((p) => p.trim());
  if (jlParts.length > 1 && rlParts.length > 1) {
    const jlState = jlParts[jlParts.length - 1];
    const rlState = rlParts[rlParts.length - 1];
    if (jlState === rlState) return 0.7;
  }

  return 0.1;
}

/**
 * Sort jobs by match score descending.
 */
export function rankJobs(
  jobs: JobData[],
  resume: ResumeProfile
): MatchResult[] {
  return jobs
    .map((job) => computeMatch(job, resume))
    .sort((a, b) => b.score - a.score);
}

package com.enterprise.platform.hiring.matching;

import com.enterprise.platform.hiring.CandidateProfile;
import com.enterprise.platform.hiring.JobApplication;
import com.enterprise.platform.hiring.JobOpening;
import com.enterprise.platform.hiring.matching.dto.MatchingDtos.EvidenceItemDto;
import com.enterprise.platform.hiring.matching.dto.MatchingDtos.MatchingWeights;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Component
public class SemanticMatchingEngine {

    public static final String ENGINE_VERSION = "nexora-semantic-v1.0";

    private static final Map<String, Set<String>> SEMANTIC_EQUIVALENTS = Map.ofEntries(
            Map.entry("java", Set.of("spring", "spring boot", "j2ee", "hibernate", "jpa", "maven", "gradle")),
            Map.entry("spring boot", Set.of("java", "spring", "spring mvc", "spring security", "microservices")),
            Map.entry("react", Set.of("reactjs", "react.js", "frontend", "next.js", "redux", "typescript", "javascript")),
            Map.entry("typescript", Set.of("javascript", "js", "ts", "react", "angular", "node.js")),
            Map.entry("javascript", Set.of("js", "typescript", "node.js", "react", "vue", "frontend")),
            Map.entry("postgresql", Set.of("postgres", "sql", "rdbms", "mysql", "database", "flyway")),
            Map.entry("sql", Set.of("postgresql", "mysql", "oracle", "rdbms", "database")),
            Map.entry("docker", Set.of("containers", "containerization", "kubernetes", "k8s", "devops")),
            Map.entry("kubernetes", Set.of("k8s", "docker", "devops", "helm", "cloud")),
            Map.entry("aws", Set.of("cloud", "ec2", "s3", "lambda", "gcp", "azure")),
            Map.entry("python", Set.of("django", "flask", "fastapi", "pandas", "ml", "ai")),
            Map.entry("rest", Set.of("rest api", "restful", "api", "microservices", "http", "openapi")),
            Map.entry("microservices", Set.of("rest", "spring boot", "docker", "distributed systems", "kafka")),
            Map.entry("ci/cd", Set.of("github actions", "jenkins", "gitlab ci", "devops", "automation")),
            Map.entry("node.js", Set.of("nodejs", "node", "express", "javascript", "typescript"))
    );

    public record EvaluationResult(
            double overallScore,
            String matchCategory,
            double technicalSkillsScore,
            double experienceScore,
            double educationScore,
            double projectsScore,
            double responsibilitiesScore,
            double preferredSkillsScore,
            double noticePeriodScore,
            String salaryCompatibility,
            String noticePeriodCompatibility,
            List<String> matchedSkills,
            List<String> missingMandatorySkills,
            List<String> partiallyMatchedSkills,
            List<String> relevantProjects,
            String experienceAlignment,
            String educationAlignment,
            String responsibilityAlignment,
            List<EvidenceItemDto> evidence,
            String aiExplanation,
            String suggestedNextAction
    ) {}

    public EvaluationResult evaluate(
            JobOpening job,
            JobApplication application,
            CandidateProfile profile,
            MatchingWeights weights,
            List<String> customCriteria
    ) {
        List<EvidenceItemDto> evidence = new ArrayList<>();
        String resumeText = extractReadableResumeText(profile);
        boolean hasProfile = profile != null;
        boolean hasResumeText = !resumeText.isBlank();

        if (!hasProfile && !hasResumeText && isBlank(application.getCoverLetter())) {
            evidence.add(EvidenceItemDto.builder()
                    .source("MISSING_INFO")
                    .criterion("Profile & Resume")
                    .snippet("Candidate has not completed profile details or uploaded a readable resume; missing information is not treated as proof of lacking skills.")
                    .build());
        }

        // Build candidate corpus
        String candidateSkillsRaw = joinNonBlank(
                profile != null ? profile.getPrimarySkills() : null,
                profile != null ? profile.getSkills() : null,
                profile != null ? profile.getCertifications() : null
        );
        Set<String> candidateSkillTokens = parseSkillTokens(candidateSkillsRaw);

        String candidateFullText = joinNonBlank(
                candidateSkillsRaw,
                profile != null ? profile.getHeadline() : null,
                profile != null ? profile.getSummary() : null,
                profile != null ? profile.getCurrentDesignation() : null,
                profile != null ? profile.getEducationalQualification() : null,
                profile != null ? profile.getSpecialization() : null,
                application.getCoverLetter(),
                application.getFormResponses(),
                resumeText
        ).toLowerCase(Locale.ROOT);

        // 1. Technical Skills (mandatory + required)
        List<String> mandatorySkills = parseSkillList(job.getRequiredSkills());
        if (mandatorySkills.isEmpty()) {
            mandatorySkills = extractKeywordsFromText(job.getRequirements(), 8);
        }
        if (customCriteria != null && !customCriteria.isEmpty()) {
            mandatorySkills = new ArrayList<>(mandatorySkills);
            mandatorySkills.addAll(customCriteria);
        }

        List<String> matchedSkills = new ArrayList<>();
        List<String> partiallyMatchedSkills = new ArrayList<>();
        List<String> missingMandatorySkills = new ArrayList<>();

        double techScore;
        if (mandatorySkills.isEmpty()) {
            techScore = candidateSkillTokens.isEmpty() && !hasResumeText ? 50.0 : 75.0;
        } else {
            double earned = 0.0;
            for (String req : mandatorySkills) {
                String reqLower = req.toLowerCase(Locale.ROOT);
                if (candidateSkillTokens.contains(reqLower) || containsWord(candidateFullText, reqLower)) {
                    matchedSkills.add(req);
                    earned += 1.0;
                    evidence.add(EvidenceItemDto.builder()
                            .source(candidateSkillTokens.contains(reqLower) ? "VERIFIED_PROFILE" : "RESUME_EXTRACTED")
                            .criterion("Technical Skills")
                            .snippet("Direct match for '" + req + "'")
                            .build());
                } else {
                    String semanticMatch = findSemanticEquivalent(reqLower, candidateSkillTokens, candidateFullText);
                    if (semanticMatch != null) {
                        partiallyMatchedSkills.add(req + " (via " + semanticMatch + ")");
                        earned += 0.65;
                        evidence.add(EvidenceItemDto.builder()
                                .source("INFERRED_EQUIVALENT")
                                .criterion("Technical Skills")
                                .snippet("Semantic alignment for '" + req + "' inferred from related skill '" + semanticMatch + "'")
                                .build());
                    } else {
                        missingMandatorySkills.add(req);
                    }
                }
            }
            techScore = round1((earned / mandatorySkills.size()) * 100.0);
        }

        // 2. Relevant Experience
        Integer requiredExp = parseMinimumYears(job.getExperienceRequirements());
        Integer candExp = profile != null
                ? (profile.getRelevantExperienceYears() != null ? profile.getRelevantExperienceYears() : profile.getExperienceYears())
                : null;
        double expScore;
        String expAlignment;
        if (candExp == null) {
            expScore = 50.0; // Missing info handled fairly
            expAlignment = "Unverified: candidate experience years not specified in profile.";
            evidence.add(EvidenceItemDto.builder()
                    .source("MISSING_INFO")
                    .criterion("Experience")
                    .snippet("Candidate experience years not provided.")
                    .build());
        } else if (requiredExp == null || requiredExp == 0) {
            expScore = Math.min(100.0, 70.0 + candExp * 5.0);
            expAlignment = candExp + " years of experience (no strict minimum configured on job).";
        } else if (candExp >= requiredExp) {
            expScore = 100.0;
            expAlignment = candExp + " years meets/exceeds required " + requiredExp + "+ years.";
            evidence.add(EvidenceItemDto.builder()
                    .source("VERIFIED_PROFILE")
                    .criterion("Experience")
                    .snippet(expAlignment)
                    .build());
        } else {
            expScore = round1(Math.max(25.0, (candExp * 100.0) / requiredExp));
            expAlignment = candExp + " years vs " + requiredExp + " years required (" + (requiredExp - candExp) + " yr gap).";
        }

        // 3. Education
        double eduScore;
        String eduAlignment;
        String jobEdu = job.getEducationalQualifications();
        String candEdu = profile != null ? joinNonBlank(profile.getEducationalQualification(), profile.getSpecialization()) : "";
        if (isBlank(jobEdu)) {
            eduScore = isBlank(candEdu) ? 60.0 : 85.0;
            eduAlignment = isBlank(candEdu) ? "No specific degree requirement; candidate education not listed." : "Candidate holds: " + candEdu;
        } else if (isBlank(candEdu)) {
            eduScore = 50.0;
            eduAlignment = "Unverified: job requires '" + jobEdu + "', candidate education not specified.";
        } else {
            List<String> eduTokens = extractKeywordsFromText(jobEdu, 6);
            long hits = eduTokens.stream().filter(t -> candEdu.toLowerCase(Locale.ROOT).contains(t)).count();
            eduScore = eduTokens.isEmpty() ? 80.0 : round1(Math.min(100.0, 50.0 + (hits * 50.0 / eduTokens.size())));
            eduAlignment = "Candidate: " + candEdu + " vs Required: " + jobEdu;
            evidence.add(EvidenceItemDto.builder()
                    .source("VERIFIED_PROFILE")
                    .criterion("Education")
                    .snippet(eduAlignment)
                    .build());
        }

        // 4. Projects & Portfolio Evidence
        List<String> relevantProjects = extractProjectSentences(candidateFullText, mandatorySkills);
        double projectsScore;
        if (relevantProjects.isEmpty()) {
            projectsScore = hasResumeText || (profile != null && !isBlank(profile.getSummary())) ? 55.0 : 45.0;
        } else {
            projectsScore = Math.min(100.0, 65.0 + relevantProjects.size() * 12.0);
            evidence.add(EvidenceItemDto.builder()
                    .source(hasResumeText ? "RESUME_EXTRACTED" : "VERIFIED_PROFILE")
                    .criterion("Projects")
                    .snippet(relevantProjects.get(0))
                    .build());
        }

        // 5. Job Responsibilities Alignment
        List<String> respKeywords = extractKeywordsFromText(
                joinNonBlank(job.getResponsibilities(), job.getDescription()), 12);
        double respScore;
        String respAlignment;
        if (respKeywords.isEmpty()) {
            respScore = 70.0;
            respAlignment = "General role alignment evaluated.";
        } else {
            long matchedResp = respKeywords.stream().filter(k -> containsWord(candidateFullText, k)).count();
            respScore = round1(Math.min(100.0, 30.0 + (matchedResp * 70.0 / respKeywords.size())));
            respAlignment = matchedResp + " of " + respKeywords.size() + " key responsibility themes evidenced in profile/resume.";
        }

        // 6. Preferred Skills
        Set<String> mandatoryLower = mandatorySkills.stream()
                .map(s -> s.toLowerCase(Locale.ROOT))
                .collect(Collectors.toSet());
        List<String> prefSkills = extractKeywordsFromText(job.getRequirements(), 8).stream()
                .filter(k -> !mandatoryLower.contains(k))
                .toList();
        double prefScore;
        if (prefSkills.isEmpty()) {
            prefScore = 75.0;
        } else {
            long prefHits = prefSkills.stream().filter(k -> containsWord(candidateFullText, k)).count();
            prefScore = round1((prefHits * 100.0) / prefSkills.size());
        }

        // 7. Notice Period Compatibility & Score
        Integer noticeDays = profile != null ? profile.getNoticePeriodDays() : null;
        double noticeScore;
        String noticeCompat;
        if (noticeDays == null) {
            noticeScore = 60.0;
            noticeCompat = "UNSPECIFIED";
        } else if (noticeDays <= 30) {
            noticeScore = 100.0;
            noticeCompat = "IMMEDIATE_OR_SHORT";
        } else if (noticeDays <= 60) {
            noticeScore = 75.0;
            noticeCompat = "MODERATE";
        } else {
            noticeScore = 45.0;
            noticeCompat = "LONG";
        }

        // Separate Salary Compatibility Indicator
        String salaryCompat = evaluateSalaryCompatibility(job.getSalaryRange(), profile);

        // Weighted Overall Score
        int totalWeight = Math.max(1, weights.getTechnicalSkills() + weights.getRelevantExperience()
                + weights.getEducation() + weights.getProjects() + weights.getResponsibilities()
                + weights.getPreferredSkills() + weights.getNoticePeriod());

        double overall = round1((
                techScore * weights.getTechnicalSkills()
                        + expScore * weights.getRelevantExperience()
                        + eduScore * weights.getEducation()
                        + projectsScore * weights.getProjects()
                        + respScore * weights.getResponsibilities()
                        + prefScore * weights.getPreferredSkills()
                        + noticeScore * weights.getNoticePeriod()
        ) / totalWeight);

        String category = overall >= 80.0 ? "STRONG_MATCH"
                : overall >= 65.0 ? "GOOD_MATCH"
                : overall >= 45.0 ? "PARTIAL_MATCH"
                : "LOW_MATCH";

        String suggestedAction = overall >= 80.0 ? "RECOMMEND_SHORTLIST"
                : overall >= 65.0 ? "RECOMMEND_TECHNICAL_SCREEN"
                : hasProfile || hasResumeText ? "REVIEW_GAPS_MANUALLY"
                : "REQUEST_UPDATED_RESUME";

        String explanation = String.format(
                "Scored %.1f%% (%s). Matched %d/%d mandatory skills%s. %s %s Salary status: %s; Notice period: %s.",
                overall,
                category.replace('_', ' '),
                matchedSkills.size(),
                Math.max(mandatorySkills.size(), matchedSkills.size()),
                partiallyMatchedSkills.isEmpty() ? "" : " (" + partiallyMatchedSkills.size() + " semantic partial matches)",
                expAlignment,
                respAlignment,
                salaryCompat,
                noticeCompat
        );

        return new EvaluationResult(
                overall, category,
                techScore, expScore, eduScore, projectsScore, respScore, prefScore, noticeScore,
                salaryCompat, noticeCompat,
                matchedSkills, missingMandatorySkills, partiallyMatchedSkills, relevantProjects,
                expAlignment, eduAlignment, respAlignment,
                evidence, explanation, suggestedAction
        );
    }

    private String evaluateSalaryCompatibility(String jobSalaryRange, CandidateProfile profile) {
        if (profile == null || profile.getExpectedCtc() == null || isBlank(jobSalaryRange)) {
            return "UNSPECIFIED";
        }
        List<Double> numbers = new ArrayList<>();
        Matcher m = Pattern.compile("(\\d+(?:\\.\\d+)?)").matcher(jobSalaryRange.replace(",", ""));
        while (m.find()) {
            numbers.add(Double.parseDouble(m.group(1)));
        }
        if (numbers.isEmpty()) return "UNSPECIFIED";
        double maxBudget = numbers.get(numbers.size() - 1);
        double expected = profile.getExpectedCtc();
        if (expected <= maxBudget) return "COMPATIBLE";
        if (Boolean.TRUE.equals(profile.getCtcNegotiable()) && expected <= maxBudget * 1.15) return "NEGOTIABLE";
        return "ABOVE_BUDGET";
    }

    private String findSemanticEquivalent(String reqLower, Set<String> candidateTokens, String fullText) {
        Set<String> equivalents = SEMANTIC_EQUIVALENTS.getOrDefault(reqLower, Set.of());
        for (String eq : equivalents) {
            if (candidateTokens.contains(eq) || containsWord(fullText, eq)) {
                return eq;
            }
        }
        for (Map.Entry<String, Set<String>> entry : SEMANTIC_EQUIVALENTS.entrySet()) {
            if (entry.getValue().contains(reqLower) && (candidateTokens.contains(entry.getKey()) || containsWord(fullText, entry.getKey()))) {
                return entry.getKey();
            }
        }
        return null;
    }

    private List<String> extractProjectSentences(String fullText, List<String> skills) {
        if (isBlank(fullText)) return List.of();
        String[] sentences = fullText.split("[.\\n;]+");
        List<String> hits = new ArrayList<>();
        for (String s : sentences) {
            String trimmed = s.trim();
            if (trimmed.length() < 15 || trimmed.length() > 240) continue;
            boolean mentionsProject = trimmed.contains("project") || trimmed.contains("built")
                    || trimmed.contains("designed") || trimmed.contains("developed")
                    || trimmed.contains("implemented") || trimmed.contains("architected");
            boolean mentionsSkill = skills.stream().anyMatch(sk -> trimmed.contains(sk.toLowerCase(Locale.ROOT)));
            if (mentionsProject || mentionsSkill) {
                hits.add(trimmed);
                if (hits.size() >= 4) break;
            }
        }
        return hits;
    }

    private String extractReadableResumeText(CandidateProfile profile) {
        if (profile == null || profile.getResumeData() == null || profile.getResumeData().length == 0) {
            return "";
        }
        String raw = new String(profile.getResumeData(), StandardCharsets.UTF_8);
        String cleaned = raw.replaceAll("[^\\x20-\\x7E\\n]", " ")
                .replaceAll("\\s{2,}", " ")
                .trim();
        return cleaned.length() > 8000 ? cleaned.substring(0, 8000) : cleaned;
    }

    private List<String> parseSkillList(String raw) {
        if (isBlank(raw)) return List.of();
        return Arrays.stream(raw.split("[,;|\\n]+"))
                .map(String::trim)
                .filter(s -> !s.isEmpty() && s.length() <= 60)
                .distinct()
                .toList();
    }

    private Set<String> parseSkillTokens(String raw) {
        return parseSkillList(raw).stream().map(s -> s.toLowerCase(Locale.ROOT)).collect(Collectors.toSet());
    }

    private List<String> extractKeywordsFromText(String text, int limit) {
        if (isBlank(text)) return List.of();
        Set<String> stopWords = Set.of("and", "the", "for", "with", "that", "this", "from", "will", "have", "your", "work", "team", "role", "must", "good", "strong", "years", "experience", "required");
        return Arrays.stream(text.toLowerCase(Locale.ROOT).split("[^a-z0-9+#./-]+"))
                .map(String::trim)
                .filter(w -> w.length() >= 3 && !stopWords.contains(w))
                .distinct()
                .limit(limit)
                .toList();
    }

    private Integer parseMinimumYears(String expReq) {
        if (isBlank(expReq)) return null;
        Matcher m = Pattern.compile("(\\d+)").matcher(expReq);
        return m.find() ? Integer.parseInt(m.group(1)) : null;
    }

    private boolean containsWord(String text, String term) {
        if (isBlank(text) || isBlank(term)) return false;
        return text.contains(term.toLowerCase(Locale.ROOT));
    }

    private String joinNonBlank(String... parts) {
        return Arrays.stream(parts).filter(p -> !isBlank(p)).collect(Collectors.joining(" "));
    }

    private boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    private double round1(double val) {
        return Math.round(val * 10.0) / 10.0;
    }
}

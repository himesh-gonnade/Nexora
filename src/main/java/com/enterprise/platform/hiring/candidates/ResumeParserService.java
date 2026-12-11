package com.enterprise.platform.hiring.candidates;

import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.hiring.candidates.dto.CandidateDtos.CandidateProjectDto;
import com.enterprise.platform.hiring.candidates.dto.CandidateDtos.ParsedResumeResponse;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.w3c.dom.Document;
import org.w3c.dom.NodeList;

import javax.xml.parsers.DocumentBuilderFactory;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.InflaterInputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@Service
public class ResumeParserService {

    private static final long MAX_RESUME_SIZE = 10L * 1024 * 1024;
    private static final Set<String> ALLOWED_EXT = Set.of(".pdf", ".docx", ".doc", ".txt");

    private static final List<String> KNOWN_SKILLS = List.of(
            "Java", "Spring Boot", "Spring", "Hibernate", "JPA", "Python", "Django", "Flask", "FastAPI",
            "React", "React.js", "Angular", "Vue", "TypeScript", "JavaScript", "Node.js", "Express",
            "PostgreSQL", "MySQL", "MongoDB", "Redis", "SQL", "Oracle",
            "Docker", "Kubernetes", "AWS", "Azure", "GCP", "Terraform", "CI/CD", "Jenkins", "Git",
            "REST API", "GraphQL", "Microservices", "Kafka", "RabbitMQ", "HTML", "CSS", "Tailwind",
            "Machine Learning", "TensorFlow", "PyTorch", "Data Science", "Pandas", "Spark"
    );

    public record StagedResume(UUID companyId, String fileName, String contentType, long size, byte[] data, String extractedText, Instant stagedAt) {}

    private final Map<UUID, StagedResume> stagedResumes = new ConcurrentHashMap<>();

    public ParsedResumeResponse parseAndStage(UUID companyId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("Please select a resume file to upload");
        }
        if (file.getSize() > MAX_RESUME_SIZE) {
            throw ApiException.badRequest("Resume file size must not exceed 10 MB");
        }
        String fileName = file.getOriginalFilename() != null ? file.getOriginalFilename().trim() : "resume.pdf";
        String lower = fileName.toLowerCase(Locale.ROOT);
        if (ALLOWED_EXT.stream().noneMatch(lower::endsWith)) {
            throw ApiException.badRequest("Unsupported resume format. Please upload PDF, DOCX, DOC, or TXT.");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw ApiException.badRequest("Failed to read uploaded resume file");
        }

        String text = extractText(lower, bytes);
        UUID token = UUID.randomUUID();
        cleanupExpired();
        stagedResumes.put(token, new StagedResume(
                companyId,
                fileName,
                file.getContentType() != null ? file.getContentType() : "application/octet-stream",
                file.getSize(),
                bytes,
                text,
                Instant.now()
        ));

        return extractFields(token, fileName, text);
    }

    public ParsedResumeResponse parseBytes(String fileName, byte[] bytes) {
        String lower = fileName != null ? fileName.toLowerCase(Locale.ROOT) : "resume.pdf";
        String text = extractText(lower, bytes);
        return extractFields(null, fileName != null ? fileName : "resume.pdf", text);
    }

    public StagedResume consumeStagedResume(UUID token, UUID companyId) {
        if (token == null) return null;
        StagedResume staged = stagedResumes.remove(token);
        if (staged != null && !staged.companyId().equals(companyId)) {
            throw ApiException.forbidden("Resume token does not belong to active company");
        }
        return staged;
    }

    public String extractText(String lowerFileName, byte[] bytes) {
        if (lowerFileName.endsWith(".docx")) {
            return extractDocxText(bytes);
        }
        if (lowerFileName.endsWith(".pdf")) {
            return extractPdfText(bytes);
        }
        return new String(bytes, StandardCharsets.UTF_8)
                .replaceAll("[^\\x20-\\x7E\\n\\r]", " ")
                .replaceAll("\\s{2,}", " ")
                .trim();
    }

    private String extractDocxText(byte[] bytes) {
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(bytes))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                if ("word/document.xml".equals(entry.getName())) {
                    DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
                    factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
                    Document doc = factory.newDocumentBuilder().parse(zis);
                    NodeList nodes = doc.getElementsByTagName("w:t");
                    StringBuilder sb = new StringBuilder();
                    for (int i = 0; i < nodes.getLength(); i++) {
                        sb.append(nodes.item(i).getTextContent()).append(' ');
                    }
                    return sb.toString().replaceAll("\\s{2,}", " ").trim();
                }
            }
        } catch (Exception ignored) {
        }
        return "";
    }

    private String extractPdfText(byte[] bytes) {
        StringBuilder sb = new StringBuilder();
        String raw = new String(bytes, StandardCharsets.ISO_8859_1);
        // Attempt FlateDecode stream extraction first
        Matcher streamMatcher = Pattern.compile("stream\\r?\\n(.*?)\\r?\\nendstream", Pattern.DOTALL).matcher(raw);
        while (streamMatcher.find()) {
            byte[] streamBytes = streamMatcher.group(1).getBytes(StandardCharsets.ISO_8859_1);
            try (InflaterInputStream iis = new InflaterInputStream(new ByteArrayInputStream(streamBytes));
                 ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buf = new byte[4096];
                int len;
                while ((len = iis.read(buf)) > 0) {
                    out.write(buf, 0, len);
                }
                String decoded = out.toString(StandardCharsets.UTF_8);
                Matcher tj = Pattern.compile("\\(([^()\\\\]{2,150})\\)\\s*Tj").matcher(decoded);
                while (tj.find()) {
                    sb.append(tj.group(1)).append(' ');
                }
            } catch (Exception ignored) {
                // Not flate-compressed or raw text stream
            }
        }
        if (sb.isEmpty()) {
            String printable = new String(bytes, StandardCharsets.UTF_8)
                    .replaceAll("[^\\x20-\\x7E\\n\\r]", " ")
                    .replaceAll("\\s{2,}", " ");
            return printable.length() > 12000 ? printable.substring(0, 12000) : printable;
        }
        return sb.toString().replaceAll("\\s{2,}", " ").trim();
    }

    private ParsedResumeResponse extractFields(UUID token, String fileName, String text) {
        String email = findFirst(text, "[a-zA-Z0-9._%+\\-]+@[a-zA-Z0-9.\\-]+\\.[a-zA-Z]{2,}");
        String phone = findFirst(text, "(?:\\+?\\d{1,3}[\\s\\-]?)?(?:\\(?\\d{3,5}\\)?[\\s\\-]?)?\\d{3,5}[\\s\\-]?\\d{4,5}");
        String linkedin = findFirst(text, "https?://(?:www\\.)?linkedin\\.com/in/[a-zA-Z0-9\\-_%]+/?");
        String portfolio = findFirst(text, "https?://(?:github\\.com|gitlab\\.com|portfolio|behance\\.net)/[a-zA-Z0-9\\-_./]+");

        Double expYears = null;
        Matcher expM = Pattern.compile("(\\d+(?:\\.\\d+)?)\\s*\\+?\\s*(?:years?|yrs?)\\s+(?:of\\s+)?experience", Pattern.CASE_INSENSITIVE).matcher(text);
        if (!expM.find()) {
            expM = Pattern.compile("experience\\s*[:\\-]?\\s*(\\d+(?:\\.\\d+)?)\\s*\\+?\\s*(?:years?|yrs?)", Pattern.CASE_INSENSITIVE).matcher(text);
        } else {
            expYears = Double.parseDouble(expM.group(1));
        }
        if (expYears == null && expM.find()) {
            expYears = Double.parseDouble(expM.group(1));
        }

        String lowerText = text.toLowerCase(Locale.ROOT);
        List<String> matchedSkills = KNOWN_SKILLS.stream()
                .filter(sk -> lowerText.contains(sk.toLowerCase(Locale.ROOT)))
                .distinct()
                .toList();
        String skillsSummary = matchedSkills.isEmpty() ? null : String.join(", ", matchedSkills);

        String education = findFirst(text, "(?:B\\.Tech|B\\.E\\.|M\\.Tech|MCA|BCA|MBA|B\\.Sc|M\\.Sc|Bachelor(?:'s)?(?:\\s+of\\s+[A-Za-z\\s]+)?|Master(?:'s)?(?:\\s+of\\s+[A-Za-z\\s]+)?|Ph\\.?D)");
        String designation = findFirstGroup(text, "(?:Current\\s+Role|Designation|Title)\\s*[:\\-]\\s*([A-Za-z0-9\\s/&\\-]+?)(?:\\n|,|\\||$)");
        String company = findFirstGroup(text, "(?:Current\\s+Company|Company|Employer)\\s*[:\\-]\\s*([A-Za-z0-9\\s.&\\-]+?)(?:\\n|,|\\||$)");
        String location = findFirstGroup(text, "(?:Location|City|Address)\\s*[:\\-]\\s*([A-Za-z\\s,]+?)(?:\\n|\\||$)");

        Double currentCtc = parseCtc(text, "(?:Current\\s+CTC|Current\\s+Salary)\\s*[:\\-]?\\s*(\\d+(?:\\.\\d+)?)");
        Double expectedCtc = parseCtc(text, "(?:Expected\\s+CTC|Expected\\s+Salary)\\s*[:\\-]?\\s*(\\d+(?:\\.\\d+)?)");

        String noticePeriod = null;
        Integer noticeDays = null;
        Matcher npM = Pattern.compile("(?:Notice\\s+Period)\\s*[:\\-]?\\s*(\\d+)\\s*(days?|months?|weeks?)", Pattern.CASE_INSENSITIVE).matcher(text);
        if (npM.find()) {
            int val = Integer.parseInt(npM.group(1));
            String unit = npM.group(2).toLowerCase(Locale.ROOT);
            noticePeriod = val + " " + unit;
            noticeDays = unit.startsWith("month") ? val * 30 : unit.startsWith("week") ? val * 7 : val;
        } else if (lowerText.contains("immediate joiner")) {
            noticePeriod = "Immediate";
            noticeDays = 0;
        }

        // Best-effort full name from first clean line if not email/phone
        String fullName = null;
        for (String line : text.split("\\r?\\n")) {
            String trimmed = line.trim();
            if (trimmed.length() >= 3 && trimmed.length() <= 60
                    && !trimmed.contains("@")
                    && !trimmed.matches(".*\\d{4,}.*")
                    && trimmed.matches("[A-Za-z\\s.]+")) {
                fullName = trimmed;
                break;
            }
        }

        return ParsedResumeResponse.builder()
                .stagedResumeToken(token)
                .fileName(fileName)
                .fullName(fullName)
                .email(email)
                .phone(phone)
                .currentCompany(company)
                .currentDesignation(designation)
                .totalExperienceYears(expYears)
                .skillsSummary(skillsSummary)
                .currentCtc(currentCtc)
                .expectedCtc(expectedCtc)
                .noticePeriod(noticePeriod)
                .noticePeriodDays(noticeDays)
                .highestEducation(education)
                .location(location)
                .linkedinUrl(linkedin)
                .portfolioUrl(portfolio)
                .summary(text.length() > 300 ? text.substring(0, 300) + "..." : (text.isBlank() ? null : text))
                .projects(extractProjects(text))
                .extractedTextPreview(text.length() > 1000 ? text.substring(0, 1000) : text)
                .build();
    }

    private List<CandidateProjectDto> extractProjects(String text) {
        if (text == null || text.isBlank()) {
            return List.of();
        }
        Matcher section = Pattern.compile(
                "(?is)(?:^|\\n)\\s*(?:projects|key\\s+projects|academic\\s+projects|personal\\s+projects)\\s*[:\\-]?\\s*\\n(.*?)(?=\\n\\s*(?:experience|work\\s+experience|education|skills|certifications|achievements|summary|declaration)\\b|$)"
        ).matcher(text);
        if (!section.find()) {
            return List.of();
        }
        String block = section.group(1).trim();
        if (block.isBlank()) {
            return List.of();
        }
        List<CandidateProjectDto> result = new ArrayList<>();
        for (String line : block.split("\\r?\\n")) {
            String cleaned = line.replaceAll("^[•\\-*\\d.)\\s]+", "").trim();
            if (cleaned.length() >= 4 && result.size() < 5) {
                String title = cleaned.length() > 100 ? cleaned.substring(0, 100) : cleaned;
                result.add(CandidateProjectDto.builder()
                        .title(title)
                        .description(cleaned.length() > 100 ? cleaned : null)
                        .build());
            }
        }
        return result;
    }

    private Double parseCtc(String text, String regex) {
        Matcher m = Pattern.compile(regex, Pattern.CASE_INSENSITIVE).matcher(text);
        return m.find() ? Double.parseDouble(m.group(1)) : null;
    }

    private String findFirst(String text, String regex) {
        Matcher m = Pattern.compile(regex, Pattern.CASE_INSENSITIVE).matcher(text);
        return m.find() ? m.group().trim() : null;
    }

    private String findFirstGroup(String text, String regex) {
        Matcher m = Pattern.compile(regex, Pattern.CASE_INSENSITIVE).matcher(text);
        return m.find() ? m.group(1).trim() : null;
    }

    private void cleanupExpired() {
        Instant cutoff = Instant.now().minusSeconds(3600);
        stagedResumes.entrySet().removeIf(e -> e.getValue().stagedAt().isBefore(cutoff));
    }
}

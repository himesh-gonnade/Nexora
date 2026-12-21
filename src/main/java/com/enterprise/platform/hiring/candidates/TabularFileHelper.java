package com.enterprise.platform.hiring.candidates;

import com.enterprise.platform.exception.ApiException;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;

import javax.xml.parsers.DocumentBuilderFactory;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

public final class TabularFileHelper {

    public static final List<String> TEMPLATE_HEADERS = List.of(
            "Full Name", "Email", "Phone", "Current Company", "Current Designation",
            "Total Experience", "Relevant Experience", "Skills", "Current CTC", "Expected CTC",
            "Notice Period", "Highest Education", "Location", "Native Location",
            "Source", "Application Date", "Recruitment Status",
            "LinkedIn URL", "Portfolio URL", "Resume URL",
            "Previous Company", "Employment Type", "Screening Remarks", "Summary"
    );

    private TabularFileHelper() {}

    public record ParsedTable(List<String> headers, List<Map<String, String>> rows) {}

    public static ParsedTable parse(String fileName, byte[] bytes) {
        String lower = fileName != null ? fileName.toLowerCase(Locale.ROOT) : "";
        if (lower.endsWith(".csv")) {
            return parseCsv(bytes);
        }
        if (lower.endsWith(".xlsx")) {
            return parseXlsx(bytes);
        }
        throw ApiException.badRequest("Unsupported file format. Please upload a .csv or .xlsx file.");
    }

    public static Map<String, String> suggestColumnMapping(List<String> headers) {
        Map<String, String> mapping = new LinkedHashMap<>();
        for (String h : headers) {
            String norm = h.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
            String target = switch (norm) {
                case "fullname", "name", "candidatename" -> "fullName";
                case "email", "emailaddress", "mail" -> "email";
                case "phone", "phonenumber", "mobile", "contact" -> "phone";
                case "currentcompany", "company", "employer" -> "currentCompany";
                case "currentdesignation", "designation", "role", "title", "jobtitle" -> "currentDesignation";
                case "totalexperience", "experience", "expyears", "yearsofexperience" -> "totalExperienceYears";
                case "relevantexperience", "relevantexpyears" -> "relevantExperienceYears";
                case "skills", "skill", "keyskills", "technicalskills" -> "skillsSummary";
                case "currentctc", "currentsalary" -> "currentCtc";
                case "expectedctc", "expectedsalary" -> "expectedCtc";
                case "noticeperiod", "notice" -> "noticePeriod";
                case "highesteducation", "education", "qualification", "degree" -> "highestEducation";
                case "location", "city" -> "location";
                case "nativelocation", "hometown" -> "nativeLocation";
                case "source", "candidatesource" -> "source";
                case "applicationdate", "applieddate" -> "applicationDate";
                case "recruitmentstatus", "status" -> "recruitmentStatus";
                case "linkedinurl", "linkedin" -> "linkedinUrl";
                case "portfoliourl", "portfolio", "github" -> "portfolioUrl";
                case "resumeurl", "resumelink" -> "resumeUrl";
                case "previouscompany", "prevcompany" -> "previousCompany";
                case "employmenttype", "jobtype" -> "employmentType";
                case "screeningremarks", "remarks" -> "screeningRemarks";
                case "summary", "professionalsummary" -> "summary";
                default -> "";
            };
            mapping.put(h, target);
        }
        return mapping;
    }

    public static byte[] generateSampleCsv() {
        StringBuilder sb = new StringBuilder();
        sb.append(String.join(",", TEMPLATE_HEADERS)).append('\n');
        sb.append("Jane Doe,jane.doe@example.com,+1-555-0101,Acme Corp,Senior Backend Engineer,5.5,4.5,\"Java, Spring Boot, PostgreSQL\",120000,145000,30 days,B.Tech Computer Science,Remote,Austin,LinkedIn,2026-12-01,New,https://linkedin.com/in/janedoe,https://github.com/janedoe,https://example.com/resumes/janedoe.pdf,TechStart Inc,FULL_TIME,Strong microservices background,Experienced Java backend engineer\n");
        sb.append("Alex Kumar,alex.kumar@example.com,+91-9876543210,CloudScale Systems,Staff DevOps Engineer,8.0,6.5,\"Kubernetes, Terraform, AWS, Python\",2400000,3000000,60 days,M.Tech Information Technology,Bengaluru,Chennai,Referral,2026-12-05,Screening,https://linkedin.com/in/alexkumar,,https://example.com/resumes/alexkumar.pdf,StartupHub,FULL_TIME,Good cloud architecture skills,Staff SRE and cloud platform lead\n");
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    public static byte[] generateSampleXlsx() {
        List<List<String>> rows = List.of(
                TEMPLATE_HEADERS,
                List.of("Jane Doe", "jane.doe@example.com", "+1-555-0101", "Acme Corp", "Senior Backend Engineer",
                        "5.5", "4.5", "Java, Spring Boot, PostgreSQL", "120000", "145000", "30 days",
                        "B.Tech Computer Science", "Remote", "Austin", "LinkedIn", "2026-12-01", "New",
                        "https://linkedin.com/in/janedoe", "https://github.com/janedoe",
                        "https://example.com/resumes/janedoe.pdf", "TechStart Inc", "FULL_TIME",
                        "Strong microservices background", "Experienced Java backend engineer")
        );
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream();
             ZipOutputStream zos = new ZipOutputStream(baos)) {
            writeZipEntry(zos, "[Content_Types].xml", """
                    <?xml version="1.0" encoding="UTF-8"?>
                    <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
                      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
                      <Default Extension="xml" ContentType="application/xml"/>
                      <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
                      <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
                    </Types>""");
            writeZipEntry(zos, "_rels/.rels", """
                    <?xml version="1.0" encoding="UTF-8"?>
                    <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
                      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
                    </Relationships>""");
            writeZipEntry(zos, "xl/workbook.xml", """
                    <?xml version="1.0" encoding="UTF-8"?>
                    <workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
                      <sheets><sheet name="Candidates" sheetId="1" r:id="rId1"/></sheets>
                    </workbook>""");
            writeZipEntry(zos, "xl/_rels/workbook.xml.rels", """
                    <?xml version="1.0" encoding="UTF-8"?>
                    <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
                      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
                    </Relationships>""");

            StringBuilder sheet = new StringBuilder();
            sheet.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>");
            sheet.append("<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><sheetData>");
            for (int r = 0; r < rows.size(); r++) {
                sheet.append("<row r=\"").append(r + 1).append("\">");
                List<String> row = rows.get(r);
                for (int c = 0; c < row.size(); c++) {
                    String ref = colLetter(c) + (r + 1);
                    sheet.append("<c r=\"").append(ref).append("\" t=\"inlineStr\"><is><t>")
                            .append(escapeXml(row.get(c)))
                            .append("</t></is></c>");
                }
                sheet.append("</row>");
            }
            sheet.append("</sheetData></worksheet>");
            writeZipEntry(zos, "xl/worksheets/sheet1.xml", sheet.toString());
            zos.finish();
            return baos.toByteArray();
        } catch (IOException e) {
            throw ApiException.badRequest("Failed to generate Excel template");
        }
    }

    private static ParsedTable parseCsv(byte[] bytes) {
        List<List<String>> allRows = new ArrayList<>();
        String content = new String(bytes, StandardCharsets.UTF_8);
        if (content.startsWith("\uFEFF")) content = content.substring(1);

        List<String> currentRow = new ArrayList<>();
        StringBuilder currentVal = new StringBuilder();
        boolean inQuotes = false;

        for (int i = 0; i < content.length(); i++) {
            char ch = content.charAt(i);
            if (inQuotes) {
                if (ch == '"') {
                    if (i + 1 < content.length() && content.charAt(i + 1) == '"') {
                        currentVal.append('"');
                        i++;
                    } else {
                        inQuotes = false;
                    }
                } else {
                    currentVal.append(ch);
                }
            } else {
                if (ch == '"') {
                    inQuotes = true;
                } else if (ch == ',') {
                    currentRow.add(currentVal.toString().trim());
                    currentVal.setLength(0);
                } else if (ch == '\r' || ch == '\n') {
                    if (ch == '\r' && i + 1 < content.length() && content.charAt(i + 1) == '\n') i++;
                    currentRow.add(currentVal.toString().trim());
                    currentVal.setLength(0);
                    if (currentRow.stream().anyMatch(s -> !s.isEmpty())) {
                        allRows.add(currentRow);
                    }
                    currentRow = new ArrayList<>();
                } else {
                    currentVal.append(ch);
                }
            }
        }
        if (!currentVal.isEmpty() || !currentRow.isEmpty()) {
            currentRow.add(currentVal.toString().trim());
            if (currentRow.stream().anyMatch(s -> !s.isEmpty())) {
                allRows.add(currentRow);
            }
        }
        return toParsedTable(allRows);
    }

    private static ParsedTable parseXlsx(byte[] bytes) {
        List<String> sharedStrings = new ArrayList<>();
        byte[] sheetBytes = null;

        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(bytes))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                if ("xl/sharedStrings.xml".equals(entry.getName())) {
                    sharedStrings = parseSharedStrings(zis.readAllBytes());
                } else if ("xl/worksheets/sheet1.xml".equals(entry.getName())) {
                    sheetBytes = zis.readAllBytes();
                }
            }
        } catch (Exception e) {
            throw ApiException.badRequest("Failed to parse .xlsx file: " + e.getMessage());
        }

        if (sheetBytes == null) {
            throw ApiException.badRequest("Invalid .xlsx file: missing worksheet sheet1.xml");
        }

        List<List<String>> rows = new ArrayList<>();
        try {
            DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
            factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            Document doc = factory.newDocumentBuilder().parse(new ByteArrayInputStream(sheetBytes));
            NodeList rowNodes = doc.getElementsByTagName("row");
            for (int r = 0; r < rowNodes.getLength(); r++) {
                Element rowEl = (Element) rowNodes.item(r);
                NodeList cellNodes = rowEl.getElementsByTagName("c");
                Map<Integer, String> cellMap = new TreeMap<>();
                int maxCol = -1;
                for (int c = 0; c < cellNodes.getLength(); c++) {
                    Element cellEl = (Element) cellNodes.item(c);
                    String ref = cellEl.getAttribute("r");
                    int colIdx = ref.isEmpty() ? c : colIndexFromRef(ref);
                    maxCol = Math.max(maxCol, colIdx);
                    cellMap.put(colIdx, readCellValue(cellEl, sharedStrings));
                }
                List<String> rowVals = new ArrayList<>();
                for (int col = 0; col <= maxCol; col++) {
                    rowVals.add(cellMap.getOrDefault(col, ""));
                }
                if (rowVals.stream().anyMatch(s -> !s.isEmpty())) {
                    rows.add(rowVals);
                }
            }
        } catch (Exception e) {
            throw ApiException.badRequest("Failed to read Excel worksheet: " + e.getMessage());
        }

        return toParsedTable(rows);
    }

    private static List<String> parseSharedStrings(byte[] bytes) throws Exception {
        List<String> list = new ArrayList<>();
        DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
        factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
        Document doc = factory.newDocumentBuilder().parse(new ByteArrayInputStream(bytes));
        NodeList siNodes = doc.getElementsByTagName("si");
        for (int i = 0; i < siNodes.getLength(); i++) {
            list.add(siNodes.item(i).getTextContent().trim());
        }
        return list;
    }

    private static String readCellValue(Element cellEl, List<String> sharedStrings) {
        String type = cellEl.getAttribute("t");
        if ("inlineStr".equals(type)) {
            return cellEl.getTextContent().trim();
        }
        NodeList vNodes = cellEl.getElementsByTagName("v");
        if (vNodes.getLength() == 0) return "";
        String val = vNodes.item(0).getTextContent().trim();
        if ("s".equals(type)) {
            int idx = Integer.parseInt(val);
            return idx >= 0 && idx < sharedStrings.size() ? sharedStrings.get(idx) : "";
        }
        return val;
    }

    private static int colIndexFromRef(String ref) {
        int col = 0;
        for (int i = 0; i < ref.length(); i++) {
            char ch = ref.charAt(i);
            if (Character.isLetter(ch)) {
                col = col * 26 + (Character.toUpperCase(ch) - 'A' + 1);
            } else {
                break;
            }
        }
        return Math.max(0, col - 1);
    }

    private static ParsedTable toParsedTable(List<List<String>> allRows) {
        if (allRows.isEmpty()) {
            throw ApiException.badRequest("Uploaded file is empty");
        }
        List<String> headers = allRows.get(0);
        List<Map<String, String>> dataRows = new ArrayList<>();
        for (int i = 1; i < allRows.size(); i++) {
            List<String> r = allRows.get(i);
            Map<String, String> rowMap = new LinkedHashMap<>();
            for (int c = 0; c < headers.size(); c++) {
                String h = headers.get(c);
                if (!h.isEmpty()) {
                    rowMap.put(h, c < r.size() ? r.get(c) : "");
                }
            }
            dataRows.add(rowMap);
        }
        return new ParsedTable(headers, dataRows);
    }

    private static void writeZipEntry(ZipOutputStream zos, String name, String content) throws IOException {
        zos.putNextEntry(new ZipEntry(name));
        zos.write(content.getBytes(StandardCharsets.UTF_8));
        zos.closeEntry();
    }

    private static String colLetter(int index) {
        StringBuilder sb = new StringBuilder();
        int n = index;
        while (n >= 0) {
            sb.insert(0, (char) ('A' + (n % 26)));
            n = (n / 26) - 1;
        }
        return sb.toString();
    }

    private static String escapeXml(String s) {
        return s == null ? "" : s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }
}

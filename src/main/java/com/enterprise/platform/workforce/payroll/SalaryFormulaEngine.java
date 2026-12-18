package com.enterprise.platform.workforce.payroll;

import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.workforce.model.WorkforceEnums.RoundingRule;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.util.*;

/**
 * Safe recursive-descent formula evaluator for configurable payroll structures.
 * Uses BigDecimal arithmetic only, strictly whitelisted variables, zero code execution.
 */
public final class SalaryFormulaEngine {

    public static final Set<String> ALLOWED_VARIABLES = Set.of(
            "BASIC_SALARY",
            "MONTHLY_SALARY",
            "HRA",
            "ALLOWANCES",
            "DAILY_RATE",
            "HOURLY_RATE",
            "TOTAL_SCHEDULED_DAYS",
            "APPROVED_PRESENT_DAYS",
            "APPROVED_HALF_DAYS",
            "PAYABLE_DAYS",
            "APPROVED_HOURS",
            "APPROVED_PROJECT_EARNINGS",
            "INCENTIVES",
            "BONUS",
            "DEDUCTIONS",
            "LEAVE_DEDUCTIONS"
    );

    private static final MathContext MC = new MathContext(16, RoundingMode.HALF_UP);

    private SalaryFormulaEngine() {}

    public static void validate(String expression) {
        if (expression == null || expression.isBlank()) {
            throw ApiException.badRequest("Formula expression cannot be empty");
        }
        if (expression.length() > 1000) {
            throw ApiException.badRequest("Formula expression is too long (max 1000 chars)");
        }
        Map<String, BigDecimal> sampleVars = new HashMap<>();
        for (String v : ALLOWED_VARIABLES) {
            sampleVars.put(v, BigDecimal.TEN);
        }
        evaluate(expression, sampleVars, RoundingRule.ROUND_HALF_UP_2);
    }

    public static BigDecimal evaluate(String expression, Map<String, BigDecimal> variables, RoundingRule rounding) {
        List<Token> tokens = tokenize(expression);
        Parser parser = new Parser(tokens, variables);
        BigDecimal result = parser.parseExpression();
        if (!parser.isAtEnd()) {
            throw ApiException.badRequest("Unexpected token in formula: '" + parser.peek().text + "'");
        }
        return applyRounding(result, rounding);
    }

    private static BigDecimal applyRounding(BigDecimal value, RoundingRule rule) {
        if (value == null) return BigDecimal.ZERO;
        if (rule == RoundingRule.NEAREST_INTEGER) {
            return value.setScale(0, RoundingMode.HALF_UP);
        }
        if (rule == RoundingRule.NONE) {
            return value.setScale(4, RoundingMode.HALF_UP).stripTrailingZeros();
        }
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    private enum TokenType { NUMBER, IDENT, PLUS, MINUS, STAR, SLASH, LPAREN, RPAREN, COMMA, EQ, NEQ, LT, LTE, GT, GTE, EOF }

    private record Token(TokenType type, String text) {}

    private static List<Token> tokenize(String expr) {
        List<Token> out = new ArrayList<>();
        int i = 0;
        int n = expr.length();
        while (i < n) {
            char c = expr.charAt(i);
            if (Character.isWhitespace(c)) {
                i++;
                continue;
            }
            if (Character.isDigit(c) || c == '.') {
                int start = i;
                boolean dot = false;
                while (i < n && (Character.isDigit(expr.charAt(i)) || expr.charAt(i) == '.')) {
                    if (expr.charAt(i) == '.') {
                        if (dot) throw ApiException.badRequest("Invalid number in formula");
                        dot = true;
                    }
                    i++;
                }
                out.add(new Token(TokenType.NUMBER, expr.substring(start, i)));
                continue;
            }
            if (Character.isLetter(c) || c == '_') {
                int start = i;
                while (i < n && (Character.isLetterOrDigit(expr.charAt(i)) || expr.charAt(i) == '_')) {
                    i++;
                }
                out.add(new Token(TokenType.IDENT, expr.substring(start, i).toUpperCase(Locale.ROOT)));
                continue;
            }
            switch (c) {
                case '+' -> { out.add(new Token(TokenType.PLUS, "+")); i++; }
                case '-' -> { out.add(new Token(TokenType.MINUS, "-")); i++; }
                case '*' -> { out.add(new Token(TokenType.STAR, "*")); i++; }
                case '/' -> { out.add(new Token(TokenType.SLASH, "/")); i++; }
                case '(' -> { out.add(new Token(TokenType.LPAREN, "(")); i++; }
                case ')' -> { out.add(new Token(TokenType.RPAREN, ")")); i++; }
                case ',' -> { out.add(new Token(TokenType.COMMA, ",")); i++; }
                case '=' -> {
                    if (i + 1 < n && expr.charAt(i + 1) == '=') { out.add(new Token(TokenType.EQ, "==")); i += 2; }
                    else { out.add(new Token(TokenType.EQ, "=")); i++; }
                }
                case '!' -> {
                    if (i + 1 < n && expr.charAt(i + 1) == '=') { out.add(new Token(TokenType.NEQ, "!=")); i += 2; }
                    else throw ApiException.badRequest("Unsupported operator '!' in formula");
                }
                case '<' -> {
                    if (i + 1 < n && expr.charAt(i + 1) == '=') { out.add(new Token(TokenType.LTE, "<=")); i += 2; }
                    else { out.add(new Token(TokenType.LT, "<")); i++; }
                }
                case '>' -> {
                    if (i + 1 < n && expr.charAt(i + 1) == '=') { out.add(new Token(TokenType.GTE, ">=")); i += 2; }
                    else { out.add(new Token(TokenType.GT, ">")); i++; }
                }
                default -> throw ApiException.badRequest("Unsupported character '" + c + "' in formula");
            }
        }
        out.add(new Token(TokenType.EOF, ""));
        return out;
    }

    private static final class Parser {
        private final List<Token> tokens;
        private final Map<String, BigDecimal> vars;
        private int pos = 0;

        Parser(List<Token> tokens, Map<String, BigDecimal> vars) {
            this.tokens = tokens;
            this.vars = vars;
        }

        Token peek() { return tokens.get(pos); }
        boolean isAtEnd() { return peek().type == TokenType.EOF; }
        Token advance() { return tokens.get(pos++); }
        boolean match(TokenType type) {
            if (peek().type == type) { advance(); return true; }
            return false;
        }
        void expect(TokenType type, String msg) {
            if (!match(type)) throw ApiException.badRequest(msg);
        }

        BigDecimal parseExpression() {
            return parseComparison();
        }

        BigDecimal parseComparison() {
            BigDecimal left = parseAdditive();
            while (true) {
                if (match(TokenType.EQ)) left = left.compareTo(parseAdditive()) == 0 ? BigDecimal.ONE : BigDecimal.ZERO;
                else if (match(TokenType.NEQ)) left = left.compareTo(parseAdditive()) != 0 ? BigDecimal.ONE : BigDecimal.ZERO;
                else if (match(TokenType.LT)) left = left.compareTo(parseAdditive()) < 0 ? BigDecimal.ONE : BigDecimal.ZERO;
                else if (match(TokenType.LTE)) left = left.compareTo(parseAdditive()) <= 0 ? BigDecimal.ONE : BigDecimal.ZERO;
                else if (match(TokenType.GT)) left = left.compareTo(parseAdditive()) > 0 ? BigDecimal.ONE : BigDecimal.ZERO;
                else if (match(TokenType.GTE)) left = left.compareTo(parseAdditive()) >= 0 ? BigDecimal.ONE : BigDecimal.ZERO;
                else break;
            }
            return left;
        }

        BigDecimal parseAdditive() {
            BigDecimal left = parseMultiplicative();
            while (true) {
                if (match(TokenType.PLUS)) left = left.add(parseMultiplicative(), MC);
                else if (match(TokenType.MINUS)) left = left.subtract(parseMultiplicative(), MC);
                else break;
            }
            return left;
        }

        BigDecimal parseMultiplicative() {
            BigDecimal left = parseUnary();
            while (true) {
                if (match(TokenType.STAR)) left = left.multiply(parseUnary(), MC);
                else if (match(TokenType.SLASH)) {
                    BigDecimal right = parseUnary();
                    if (right.compareTo(BigDecimal.ZERO) == 0) {
                        throw ApiException.badRequest("Division by zero is not allowed in salary formula");
                    }
                    left = left.divide(right, MC);
                } else break;
            }
            return left;
        }

        BigDecimal parseUnary() {
            if (match(TokenType.MINUS)) return parseUnary().negate();
            if (match(TokenType.PLUS)) return parseUnary();
            return parsePrimary();
        }

        BigDecimal parsePrimary() {
            Token t = peek();
            if (t.type == TokenType.NUMBER) {
                advance();
                return new BigDecimal(t.text);
            }
            if (t.type == TokenType.LPAREN) {
                advance();
                BigDecimal val = parseExpression();
                expect(TokenType.RPAREN, "Missing closing ')' in formula");
                return val;
            }
            if (t.type == TokenType.IDENT) {
                advance();
                if (match(TokenType.LPAREN)) {
                    return parseFunction(t.text);
                }
                if (!ALLOWED_VARIABLES.contains(t.text)) {
                    throw ApiException.badRequest("Unsupported variable '" + t.text + "' in salary formula");
                }
                return vars.getOrDefault(t.text, BigDecimal.ZERO);
            }
            throw ApiException.badRequest("Unexpected token '" + t.text + "' in formula");
        }

        BigDecimal parseFunction(String name) {
            return switch (name) {
                case "IF" -> {
                    BigDecimal cond = parseExpression();
                    expect(TokenType.COMMA, "IF expects 3 arguments: IF(condition, thenValue, elseValue)");
                    BigDecimal thenVal = parseExpression();
                    expect(TokenType.COMMA, "IF expects 3 arguments: IF(condition, thenValue, elseValue)");
                    BigDecimal elseVal = parseExpression();
                    expect(TokenType.RPAREN, "Missing ')' after IF arguments");
                    yield cond.compareTo(BigDecimal.ZERO) != 0 ? thenVal : elseVal;
                }
                case "MIN" -> {
                    BigDecimal a = parseExpression();
                    expect(TokenType.COMMA, "MIN expects 2 arguments");
                    BigDecimal b = parseExpression();
                    expect(TokenType.RPAREN, "Missing ')' after MIN arguments");
                    yield a.min(b);
                }
                case "MAX" -> {
                    BigDecimal a = parseExpression();
                    expect(TokenType.COMMA, "MAX expects 2 arguments");
                    BigDecimal b = parseExpression();
                    expect(TokenType.RPAREN, "Missing ')' after MAX arguments");
                    yield a.max(b);
                }
                case "ROUND" -> {
                    BigDecimal a = parseExpression();
                    int scale = 2;
                    if (match(TokenType.COMMA)) {
                        scale = parseExpression().intValue();
                    }
                    expect(TokenType.RPAREN, "Missing ')' after ROUND arguments");
                    yield a.setScale(Math.max(0, Math.min(4, scale)), RoundingMode.HALF_UP);
                }
                default -> throw ApiException.badRequest("Unsupported function '" + name + "' in salary formula");
            };
        }
    }
}

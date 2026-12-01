package com.logitrack.service;

import com.logitrack.domain.Enums;
import com.logitrack.domain.Invoice;
import com.logitrack.domain.Quotation;
import com.logitrack.dto.Dtos.DashboardStats;
import com.logitrack.dto.Dtos.MonthRevenue;
import com.logitrack.repo.InvoiceRepository;
import com.logitrack.repo.QuotationRepository;
import com.logitrack.repo.ShipmentRepository;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class ReportService {
    /** Generic table so the frontend can render every report the same way. */
    public record Table(String title, List<String> headers, List<List<Object>> rows, List<Object> totals) {}

    private final InvoiceRepository invoices;
    private final QuotationRepository quotations;
    private final ShipmentRepository shipments;

    public ReportService(InvoiceRepository invoices, QuotationRepository quotations, ShipmentRepository shipments) {
        this.invoices = invoices;
        this.quotations = quotations;
        this.shipments = shipments;
    }

    public DashboardStats dashboard() {
        LocalDate today = LocalDate.now();
        LocalDate monthStart = today.withDayOfMonth(1);
        long qMonth = quotations.findByQuotationDateBetweenOrderByQuotationDateAsc(monthStart, today).size();
        long pendingQ = quotations.countByStatus(Enums.QuotationStatus.DRAFT) + quotations.countByStatus(Enums.QuotationStatus.SENT);
        long bookingsToday = shipments.countByPickupDate(today);
        long active = shipments.countByStatusIn(ShipmentService.ACTIVE);
        long inTransit = shipments.countByStatusIn(EnumSet.of(Enums.ShipmentStatus.IN_TRANSIT));
        long delivered = shipments.findByPickupDateBetweenOrderByPickupDateAsc(monthStart, today).stream()
                .filter(s -> s.getStatus() == Enums.ShipmentStatus.DELIVERED).count();
        BigDecimal revMonth = invoices.sumGrandTotal(monthStart, today);
        BigDecimal revToday = invoices.sumGrandTotal(today, today);
        List<Invoice> unpaid = invoices.findByCancelledFalseAndBalanceAmountGreaterThanOrderByInvoiceDateAsc(BigDecimal.ZERO);

        List<MonthRevenue> months = new ArrayList<>();
        YearMonth ym = YearMonth.from(today).minusMonths(5);
        for (int i = 0; i < 6; i++, ym = ym.plusMonths(1)) {
            months.add(new MonthRevenue(ym.format(DateTimeFormatter.ofPattern("MMM yy")),
                    invoices.sumGrandTotal(ym.atDay(1), ym.atEndOfMonth())));
        }
        return new DashboardStats(qMonth, pendingQ, bookingsToday, active, inTransit, delivered,
                revMonth, revToday, invoices.sumOutstanding(), unpaid.size(), months);
    }

    public Table sales(LocalDate from, LocalDate to) {
        List<List<Object>> rows = new ArrayList<>();
        BigDecimal taxable = BigDecimal.ZERO, tax = BigDecimal.ZERO, total = BigDecimal.ZERO, paid = BigDecimal.ZERO, bal = BigDecimal.ZERO;
        for (Invoice i : invoices.findByInvoiceDateBetweenAndCancelledFalseOrderByInvoiceDateAsc(from, to)) {
            BigDecimal t = i.getCgst().add(i.getSgst()).add(i.getIgst());
            rows.add(List.of(i.getInvoiceNumber(), i.getInvoiceDate().toString(), i.getClient().getName(),
                    nv(i.getFromPlace()) + " → " + nv(i.getToPlace()), i.getTaxableAmount(), t, i.getGrandTotal(),
                    i.getPaidAmount(), i.getBalanceAmount(), i.getPaymentStatus().name()));
            taxable = taxable.add(i.getTaxableAmount());
            tax = tax.add(t);
            total = total.add(i.getGrandTotal());
            paid = paid.add(i.getPaidAmount());
            bal = bal.add(i.getBalanceAmount());
        }
        return new Table("Sales / Invoice Report " + from + " to " + to,
                List.of("Invoice No", "Date", "Client", "Route", "Taxable", "GST", "Total", "Paid", "Balance", "Status"),
                rows, Arrays.asList("TOTAL", "", "", "", taxable, tax, total, paid, bal, ""));
    }

    public Table outstanding() {
        Map<String, BigDecimal[]> byClient = new TreeMap<>();
        for (Invoice i : invoices.findByCancelledFalseAndBalanceAmountGreaterThanOrderByInvoiceDateAsc(BigDecimal.ZERO)) {
            BigDecimal[] v = byClient.computeIfAbsent(i.getClient().getName(), k -> new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO});
            v[0] = v[0].add(BigDecimal.ONE);
            v[1] = v[1].add(i.getGrandTotal());
            v[2] = v[2].add(i.getPaidAmount());
            v[3] = v[3].add(i.getBalanceAmount());
        }
        List<List<Object>> rows = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO;
        for (var e : byClient.entrySet()) {
            rows.add(List.of(e.getKey(), e.getValue()[0].intValue(), e.getValue()[1], e.getValue()[2], e.getValue()[3]));
            total = total.add(e.getValue()[3]);
        }
        return new Table("Client-wise Outstanding", List.of("Client", "Unpaid Invoices", "Billed", "Received", "Balance Due"),
                rows, Arrays.asList("TOTAL", "", "", "", total));
    }

    public Table vehicles(LocalDate from, LocalDate to) {
        Map<String, BigDecimal[]> byVehicle = new TreeMap<>();
        for (Invoice i : invoices.findByInvoiceDateBetweenAndCancelledFalseOrderByInvoiceDateAsc(from, to)) {
            String v = i.getVehicleNumber() == null || i.getVehicleNumber().isBlank() ? "(not set)" : i.getVehicleNumber();
            BigDecimal[] a = byVehicle.computeIfAbsent(v, k -> new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO});
            a[0] = a[0].add(BigDecimal.ONE);
            a[1] = a[1].add(BillCalculator.nz(i.getTransportCharge()));
            a[2] = a[2].add(i.getGrandTotal());
        }
        List<List<Object>> rows = new ArrayList<>();
        BigDecimal transport = BigDecimal.ZERO, total = BigDecimal.ZERO;
        int trips = 0;
        for (var e : byVehicle.entrySet()) {
            rows.add(List.of(e.getKey(), e.getValue()[0].intValue(), e.getValue()[1], e.getValue()[2]));
            trips += e.getValue()[0].intValue();
            transport = transport.add(e.getValue()[1]);
            total = total.add(e.getValue()[2]);
        }
        return new Table("Vehicle-wise Trips & Revenue " + from + " to " + to,
                List.of("Vehicle", "Trips (Invoiced)", "Transport Charges", "Total Billed"),
                rows, Arrays.asList("TOTAL", trips, transport, total));
    }

    public Table quotations(LocalDate from, LocalDate to) {
        List<List<Object>> rows = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO;
        for (Quotation q : quotations.findByQuotationDateBetweenOrderByQuotationDateAsc(from, to)) {
            rows.add(List.of(q.getQuotationNumber(), q.getQuotationDate().toString(), q.getClient().getName(),
                    nv(q.getFromPlace()) + " → " + nv(q.getToPlace()), q.getGrandTotal(), q.getStatus().name()));
            total = total.add(q.getGrandTotal());
        }
        return new Table("Quotation Report " + from + " to " + to,
                List.of("Quotation No", "Date", "Client", "Route", "Amount", "Status"),
                rows, Arrays.asList("TOTAL", "", "", "", total, ""));
    }

    public byte[] toExcel(Table table) {
        try (Workbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sh = wb.createSheet("Report");
            CellStyle bold = wb.createCellStyle();
            Font f = wb.createFont();
            f.setBold(true);
            bold.setFont(f);
            CellStyle money = wb.createCellStyle();
            money.setDataFormat(wb.createDataFormat().getFormat("#,##0.00"));

            int r = 0;
            Row title = sh.createRow(r++);
            title.createCell(0).setCellValue(table.title());
            title.getCell(0).setCellStyle(bold);
            r++;
            Row head = sh.createRow(r++);
            for (int c = 0; c < table.headers().size(); c++) {
                Cell cell = head.createCell(c);
                cell.setCellValue(table.headers().get(c));
                cell.setCellStyle(bold);
            }
            for (List<Object> row : table.rows()) writeRow(sh.createRow(r++), row, money, null);
            if (table.totals() != null) writeRow(sh.createRow(r), table.totals(), money, bold);
            for (int c = 0; c < table.headers().size(); c++) sh.autoSizeColumn(c);
            wb.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Could not create Excel file", e);
        }
    }

    private void writeRow(Row row, List<Object> values, CellStyle money, CellStyle style) {
        for (int c = 0; c < values.size(); c++) {
            Object v = values.get(c);
            Cell cell = row.createCell(c);
            if (v instanceof BigDecimal bd) {
                cell.setCellValue(bd.doubleValue());
                cell.setCellStyle(money);
            } else if (v instanceof Number num) {
                cell.setCellValue(num.doubleValue());
            } else {
                cell.setCellValue(v == null ? "" : v.toString());
                if (style != null) cell.setCellStyle(style);
            }
        }
    }

    private static String nv(String s) {
        return s == null ? "" : s;
    }
}

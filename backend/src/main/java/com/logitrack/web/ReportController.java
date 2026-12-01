package com.logitrack.web;

import com.logitrack.dto.Dtos.DashboardStats;
import com.logitrack.service.ReportService;
import com.logitrack.service.ReportService.Table;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api")
public class ReportController {
    private static final MediaType XLSX =
            MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    private final ReportService reports;

    public ReportController(ReportService reports) {
        this.reports = reports;
    }

    @GetMapping("/dashboard")
    public DashboardStats dashboard() {
        return reports.dashboard();
    }

    @GetMapping("/reports/{type}")
    public Table report(@PathVariable String type,
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        LocalDate f = from != null ? from : LocalDate.now().withDayOfMonth(1);
        LocalDate t = to != null ? to : LocalDate.now();
        return switch (type) {
            case "sales" -> reports.sales(f, t);
            case "outstanding" -> reports.outstanding();
            case "vehicles" -> reports.vehicles(f, t);
            case "quotations" -> reports.quotations(f, t);
            default -> throw ApiException.notFound("Report");
        };
    }

    @GetMapping("/reports/{type}/excel")
    public ResponseEntity<byte[]> excel(@PathVariable String type,
                                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        Table table = report(type, from, to);
        return Downloads.file(reports.toExcel(table), type + "-report.xlsx", XLSX, false);
    }
}

package com.logitrack.service;

import com.logitrack.domain.Client;
import com.logitrack.domain.CompanySettings;
import com.logitrack.domain.Enums;
import com.logitrack.domain.Invoice;
import com.logitrack.domain.Quotation;
import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.DecimalFormat;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;

/** Generates printable A4 PDFs for quotations and invoices. */
@Service
public class PdfService {
    private static final Color BRAND = new Color(13, 71, 161);
    private static final Color LIGHT = new Color(232, 240, 254);
    private static final Font H1 = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 16, BRAND);
    private static final Font TITLE = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 13, Color.WHITE);
    private static final Font B = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9);
    private static final Font N = FontFactory.getFont(FontFactory.HELVETICA, 9);
    private static final Font S = FontFactory.getFont(FontFactory.HELVETICA, 8, Color.DARK_GRAY);
    private static final DateTimeFormatter DF = DateTimeFormatter.ofPattern("dd-MM-yyyy");
    private static final DecimalFormat MONEY = new DecimalFormat("#,##,##0.00");

    private final SettingsService settings;

    public PdfService(SettingsService settings) {
        this.settings = settings;
    }

    public byte[] quotation(Quotation q) {
        Map<String, BigDecimal> charges = new LinkedHashMap<>();
        charges.put("Vehicle Rent" + (q.getVehicleType() != null && !q.getVehicleType().isBlank() ? " (" + q.getVehicleType() + ")" : ""), q.getVehicleRent());
        charges.put("Labour Charge", q.getLabourCharge());
        charges.put("Material Cost", q.getMaterialCost());
        charges.put(label(q.getOtherChargesLabel()), q.getOtherCharges());

        Map<String, String> meta = new LinkedHashMap<>();
        meta.put("Quotation No", q.getQuotationNumber());
        meta.put("Date", date(q.getQuotationDate()));
        meta.put("Valid Until", date(q.getValidUntil()));

        Map<String, String> route = new LinkedHashMap<>();
        route.put("From", q.getFromPlace());
        route.put("To", q.getToPlace());
        route.put("Material", q.getMaterialDescription());

        Totals t = new Totals(q.getSubtotal(), q.getDiscount(), q.getTaxableAmount(), q.getTaxType(), q.getGstPercent(),
                q.getCgst(), q.getSgst(), q.getIgst(), q.getRoundOff(), q.getGrandTotal());
        return build("QUOTATION", q.getClient(), meta, route, charges, t, q.getNotes(), null);
    }

    public byte[] invoice(Invoice i) {
        Map<String, BigDecimal> charges = new LinkedHashMap<>();
        charges.put("Packing Charge", i.getPackingCharge());
        charges.put("Loading Charge", i.getLoadingCharge());
        charges.put("Unloading Charge", i.getUnloadingCharge());
        charges.put("Transport Charge", i.getTransportCharge());
        charges.put("Tracking Charge", i.getTrackingCharge());
        charges.put("Labour Charge", i.getLabourCharge());
        charges.put("Material Cost", i.getMaterialCost());
        charges.put(label(i.getOtherChargesLabel()), i.getOtherCharges());

        Map<String, String> meta = new LinkedHashMap<>();
        meta.put("Invoice No", i.getInvoiceNumber());
        meta.put("Date", date(i.getInvoiceDate()));
        meta.put("Due Date", date(i.getDueDate()));
        if (i.getShipment() != null) {
            meta.put("Booking No", i.getShipment().getBookingNumber());
            meta.put("Tracking No", i.getShipment().getTrackingNumber());
        }

        Map<String, String> route = new LinkedHashMap<>();
        route.put("From", i.getFromPlace());
        route.put("To", i.getToPlace());
        route.put("Vehicle No", i.getVehicleNumber());
        route.put("Material", i.getMaterialDescription());
        route.put("Quantity", i.getQuantity());
        route.put("Weight", i.getWeight());

        Totals t = new Totals(i.getSubtotal(), i.getDiscount(), i.getTaxableAmount(), i.getTaxType(), i.getGstPercent(),
                i.getCgst(), i.getSgst(), i.getIgst(), i.getRoundOff(), i.getGrandTotal());
        String payment = "Paid: Rs. " + money(i.getPaidAmount()) + "    Balance: Rs. " + money(i.getBalanceAmount())
                + "    Status: " + i.getPaymentStatus();
        return build(i.isCancelled() ? "TAX INVOICE (CANCELLED)" : "TAX INVOICE", i.getClient(), meta, route, charges, t, i.getNotes(), payment);
    }

    private record Totals(BigDecimal subtotal, BigDecimal discount, BigDecimal taxable, Enums.TaxType taxType,
                          BigDecimal gstPercent, BigDecimal cgst, BigDecimal sgst, BigDecimal igst,
                          BigDecimal roundOff, BigDecimal grand) {}

    private byte[] build(String title, Client client, Map<String, String> meta, Map<String, String> route,
                         Map<String, BigDecimal> charges, Totals t, String notes, String paymentLine) {
        CompanySettings c = settings.get();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document doc = new Document(PageSize.A4, 36, 36, 36, 36);
        PdfWriter.getInstance(doc, out);
        doc.open();

        // ---- Header: logo + company details
        PdfPTable header = new PdfPTable(new float[]{1.2f, 4f});
        header.setWidthPercentage(100);
        PdfPCell logoCell = new PdfPCell();
        logoCell.setBorder(Rectangle.NO_BORDER);
        Image logo = logo(c.getLogoDataUrl());
        if (logo != null) {
            logo.scaleToFit(80, 60);
            logoCell.addElement(logo);
        }
        header.addCell(logoCell);
        PdfPCell comp = new PdfPCell();
        comp.setBorder(Rectangle.NO_BORDER);
        comp.addElement(new Paragraph(nv(c.getCompanyName()), H1));
        comp.addElement(new Paragraph(nv(c.getAddress()), N));
        comp.addElement(new Paragraph(join("Phone: ", c.getPhone(), "   Email: ", c.getEmail()), N));
        if (c.getGstin() != null && !c.getGstin().isBlank()) comp.addElement(new Paragraph("GSTIN: " + c.getGstin(), B));
        header.addCell(comp);
        doc.add(header);

        // ---- Title bar
        PdfPTable bar = new PdfPTable(1);
        bar.setWidthPercentage(100);
        bar.setSpacingBefore(8);
        PdfPCell tc = new PdfPCell(new Phrase(title, TITLE));
        tc.setBackgroundColor(BRAND);
        tc.setHorizontalAlignment(Element.ALIGN_CENTER);
        tc.setPadding(6);
        tc.setBorder(Rectangle.NO_BORDER);
        bar.addCell(tc);
        doc.add(bar);

        // ---- Bill to + document meta
        PdfPTable party = new PdfPTable(2);
        party.setWidthPercentage(100);
        party.setSpacingBefore(8);
        PdfPCell to = new PdfPCell();
        to.setPadding(6);
        to.addElement(new Paragraph("To,", S));
        to.addElement(new Paragraph(nv(client.getName()), B));
        to.addElement(new Paragraph(join("", client.getAddress(), ", ", client.getCity())
                + (client.getPincode() != null && !client.getPincode().isBlank() ? " - " + client.getPincode() : ""), N));
        if (client.getPhone() != null) to.addElement(new Paragraph("Phone: " + client.getPhone(), N));
        if (client.getGstin() != null && !client.getGstin().isBlank()) to.addElement(new Paragraph("GSTIN: " + client.getGstin(), N));
        party.addCell(to);
        PdfPCell m = new PdfPCell();
        m.setPadding(6);
        meta.forEach((k, v) -> m.addElement(new Paragraph(k + ": " + nv(v), k.endsWith("No") ? B : N)));
        party.addCell(m);
        doc.add(party);

        // ---- Shipment / route details
        PdfPTable rt = new PdfPTable(new float[]{1.3f, 4f});
        rt.setWidthPercentage(100);
        rt.setSpacingBefore(6);
        route.forEach((k, v) -> {
            if (v != null && !v.isBlank()) {
                rt.addCell(cell(k, B, LIGHT, Element.ALIGN_LEFT));
                rt.addCell(cell(v, N, null, Element.ALIGN_LEFT));
            }
        });
        doc.add(rt);

        // ---- Charges
        PdfPTable ch = new PdfPTable(new float[]{0.5f, 4f, 1.6f});
        ch.setWidthPercentage(100);
        ch.setSpacingBefore(8);
        ch.addCell(cell("#", B, LIGHT, Element.ALIGN_CENTER));
        ch.addCell(cell("Description", B, LIGHT, Element.ALIGN_LEFT));
        ch.addCell(cell("Amount (Rs.)", B, LIGHT, Element.ALIGN_RIGHT));
        int n = 1;
        for (Map.Entry<String, BigDecimal> e : charges.entrySet()) {
            if (e.getValue() == null || e.getValue().signum() == 0) continue;
            ch.addCell(cell(String.valueOf(n++), N, null, Element.ALIGN_CENTER));
            ch.addCell(cell(e.getKey(), N, null, Element.ALIGN_LEFT));
            ch.addCell(cell(money(e.getValue()), N, null, Element.ALIGN_RIGHT));
        }
        totalRow(ch, "Sub Total", t.subtotal(), false);
        if (t.discount() != null && t.discount().signum() > 0) totalRow(ch, "Less: Discount", t.discount(), false);
        if (t.taxType() != Enums.TaxType.NONE && t.gstPercent() != null && t.gstPercent().signum() > 0) {
            totalRow(ch, "Taxable Amount", t.taxable(), false);
            if (t.taxType() == Enums.TaxType.INTRA_STATE) {
                BigDecimal half = t.gstPercent().divide(BigDecimal.valueOf(2), 2, RoundingMode.HALF_UP).stripTrailingZeros();
                totalRow(ch, "CGST @ " + half.toPlainString() + "%", t.cgst(), false);
                totalRow(ch, "SGST @ " + half.toPlainString() + "%", t.sgst(), false);
            } else {
                totalRow(ch, "IGST @ " + t.gstPercent().stripTrailingZeros().toPlainString() + "%", t.igst(), false);
            }
        }
        if (t.roundOff() != null && t.roundOff().signum() != 0) totalRow(ch, "Round Off", t.roundOff(), false);
        totalRow(ch, "GRAND TOTAL", t.grand(), true);
        doc.add(ch);

        Paragraph words = new Paragraph(AmountInWords.convert(t.grand()), B);
        words.setSpacingBefore(4);
        doc.add(words);
        if (paymentLine != null) doc.add(new Paragraph(paymentLine, N));
        if (notes != null && !notes.isBlank()) {
            Paragraph p = new Paragraph("Notes: " + notes, N);
            p.setSpacingBefore(6);
            doc.add(p);
        }

        // ---- Bank details + terms + signature
        PdfPTable foot = new PdfPTable(2);
        foot.setWidthPercentage(100);
        foot.setSpacingBefore(12);
        PdfPCell bank = new PdfPCell();
        bank.setPadding(6);
        bank.addElement(new Paragraph("Bank Details", B));
        bank.addElement(new Paragraph(join("Bank: ", c.getBankName(), "  Branch: ", c.getBankBranch()), N));
        bank.addElement(new Paragraph(join("A/c No: ", c.getBankAccountNumber(), "", null), N));
        bank.addElement(new Paragraph(join("IFSC: ", c.getBankIfsc(), "", null), N));
        if (c.getUpiId() != null && !c.getUpiId().isBlank()) bank.addElement(new Paragraph("UPI: " + c.getUpiId(), N));
        if (c.getTermsAndConditions() != null && !c.getTermsAndConditions().isBlank()) {
            bank.addElement(new Paragraph("Terms & Conditions", B));
            bank.addElement(new Paragraph(c.getTermsAndConditions(), S));
        }
        foot.addCell(bank);
        PdfPCell sign = new PdfPCell();
        sign.setPadding(6);
        Paragraph forC = new Paragraph("For " + nv(c.getCompanyName()), B);
        forC.setAlignment(Element.ALIGN_RIGHT);
        sign.addElement(forC);
        Paragraph space = new Paragraph("\n\n\n");
        sign.addElement(space);
        Paragraph auth = new Paragraph("Authorised Signatory", N);
        auth.setAlignment(Element.ALIGN_RIGHT);
        sign.addElement(auth);
        foot.addCell(sign);
        doc.add(foot);

        Paragraph gen = new Paragraph("This is a computer generated document.", S);
        gen.setAlignment(Element.ALIGN_CENTER);
        gen.setSpacingBefore(8);
        doc.add(gen);

        doc.close();
        return out.toByteArray();
    }

    private void totalRow(PdfPTable t, String label, BigDecimal value, boolean strong) {
        Font f = strong ? FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11) : B;
        PdfPCell l = cell(label, f, strong ? LIGHT : null, Element.ALIGN_RIGHT);
        l.setColspan(2);
        t.addCell(l);
        t.addCell(cell(money(value), f, strong ? LIGHT : null, Element.ALIGN_RIGHT));
    }

    private PdfPCell cell(String text, Font font, Color bg, int align) {
        PdfPCell c = new PdfPCell(new Phrase(nv(text), font));
        c.setPadding(5);
        c.setHorizontalAlignment(align);
        if (bg != null) c.setBackgroundColor(bg);
        return c;
    }

    private Image logo(String dataUrl) {
        try {
            if (dataUrl == null || !dataUrl.contains(",")) return null;
            byte[] bytes = Base64.getDecoder().decode(dataUrl.substring(dataUrl.indexOf(',') + 1));
            return Image.getInstance(bytes);
        } catch (Exception e) {
            return null;
        }
    }

    private static String label(String l) {
        return l == null || l.isBlank() ? "Other Charges" : l;
    }

    private static String money(BigDecimal v) {
        return MONEY.format(v == null ? BigDecimal.ZERO : v);
    }

    private static String date(LocalDate d) {
        return d == null ? "" : d.format(DF);
    }

    private static String nv(String s) {
        return s == null ? "" : s;
    }

    private static String join(String l1, String v1, String l2, String v2) {
        StringBuilder sb = new StringBuilder();
        if (v1 != null && !v1.isBlank()) sb.append(l1).append(v1);
        if (v2 != null && !v2.isBlank()) sb.append(l2).append(v2);
        return sb.toString();
    }
}

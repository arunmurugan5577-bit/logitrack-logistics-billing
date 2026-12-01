package com.logitrack.service;

import com.logitrack.domain.Enums;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/** GST and total calculation shared by quotations and invoices. */
public final class BillCalculator {
    private BillCalculator() {}

    public record Totals(BigDecimal subtotal, BigDecimal taxable, BigDecimal cgst, BigDecimal sgst,
                         BigDecimal igst, BigDecimal roundOff, BigDecimal grandTotal) {}

    public static BigDecimal nz(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }

    public static Totals compute(List<BigDecimal> charges, BigDecimal discount, BigDecimal gstPercent, Enums.TaxType taxType) {
        BigDecimal subtotal = charges.stream().map(BillCalculator::nz).reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal taxable = subtotal.subtract(nz(discount));
        if (taxable.signum() < 0) taxable = BigDecimal.ZERO;
        taxable = taxable.setScale(2, RoundingMode.HALF_UP);

        BigDecimal rate = nz(gstPercent);
        if (taxType == null) taxType = Enums.TaxType.INTRA_STATE;
        BigDecimal tax = taxType == Enums.TaxType.NONE ? BigDecimal.ZERO
                : taxable.multiply(rate).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);

        BigDecimal cgst = BigDecimal.ZERO.setScale(2), sgst = BigDecimal.ZERO.setScale(2), igst = BigDecimal.ZERO.setScale(2);
        if (taxType == Enums.TaxType.INTRA_STATE) {
            cgst = tax.divide(BigDecimal.valueOf(2), 2, RoundingMode.HALF_UP);
            sgst = tax.subtract(cgst);
        } else if (taxType == Enums.TaxType.INTER_STATE) {
            igst = tax;
        }
        BigDecimal raw = taxable.add(tax);
        BigDecimal grand = raw.setScale(0, RoundingMode.HALF_UP).setScale(2);
        BigDecimal roundOff = grand.subtract(raw);
        return new Totals(subtotal, taxable, cgst, sgst, igst, roundOff, grand);
    }
}

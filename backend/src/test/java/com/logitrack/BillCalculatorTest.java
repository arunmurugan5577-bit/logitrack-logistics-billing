package com.logitrack;

import com.logitrack.domain.Enums;
import com.logitrack.service.AmountInWords;
import com.logitrack.service.BillCalculator;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class BillCalculatorTest {

    @Test
    void intraStateSplitsGstAndRounds() {
        var t = BillCalculator.compute(List.of(new BigDecimal("6500"), new BigDecimal("500"), new BigDecimal("1000.50")),
                new BigDecimal("100"), new BigDecimal("18"), Enums.TaxType.INTRA_STATE);
        assertThat(t.subtotal()).isEqualByComparingTo("8000.50");
        assertThat(t.taxable()).isEqualByComparingTo("7900.50");
        assertThat(t.cgst()).isEqualByComparingTo("711.05");
        assertThat(t.sgst()).isEqualByComparingTo("711.04");
        assertThat(t.grandTotal()).isEqualByComparingTo("9323");
        assertThat(t.roundOff()).isEqualByComparingTo("0.41");
    }

    @Test
    void interStateUsesIgst() {
        var t = BillCalculator.compute(List.of(new BigDecimal("10000")), null, new BigDecimal("12"), Enums.TaxType.INTER_STATE);
        assertThat(t.igst()).isEqualByComparingTo("1200");
        assertThat(t.cgst()).isEqualByComparingTo("0");
        assertThat(t.grandTotal()).isEqualByComparingTo("11200");
    }

    @Test
    void amountInWordsIndianFormat() {
        assertThat(AmountInWords.convert(new BigDecimal("125450.50")))
                .isEqualTo("Rupees One Lakh Twenty Five Thousand Four Hundred Fifty and Fifty Paise Only");
    }
}

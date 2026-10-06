// ternary_alu.sv — balanced-ternary ALU slice (base-3 track)
// 12-trit words, each trit on 2 binary wires: 00=-1, 01=0, 10=+1, 11=FAULT.
// Ternary semantics, binary gates (sky130). Any 11 trit anywhere ->
// fault_o asserted, result forced to all-11 (no silent passthroughs).
//
// Ops: TADD(0) TSUB(1) TNEG(2) TMUL(3) TCMP(4)
// TCMP returns a single trit in result_o[1:0]: 00=a<b, 01=a==b, 10=a>b.
`timescale 1ns/1ps

module ternary_alu (
  input  logic [2:0]  op_i,       // 0..4
  input  logic [23:0] a_i,        // 12 trits, 2 bits each, MSB first
  input  logic [23:0] b_i,
  output logic [23:0] result_o,
  output logic        fault_o
);

  // --- trit helpers -------------------------------------------------
  // decode 2-bit code to signed value -1/0/+1 (11 -> 0, flagged separately)
  function automatic logic signed [2:0] trit_val(input [1:0] c);
    case (c)
      2'b00:   trit_val = -3'sd1;
      2'b10:   trit_val =  3'sd1;
      default: trit_val =  3'sd0; // 01 zero, 11 invalid->0 (fault handled outside)
    endcase
  endfunction

  function automatic [1:0] trit_enc(input logic signed [2:0] v);
    case (v)
      -3'sd1:  trit_enc = 2'b00;
       3'sd1:  trit_enc = 2'b10;
      default: trit_enc = 2'b01;
    endcase
  endfunction

  // single-trit full adder: {carry_o, sum_o} as 2-bit codes
  function automatic [3:0] trit_fa(input [1:0] a, input [1:0] b, input [1:0] cin);
    logic signed [3:0] s;
    logic signed [2:0] sum_v;
    logic signed [2:0] carry_v;
    s = trit_val(a) + trit_val(b) + trit_val(cin);
    if (s >= 2)       begin sum_v = s - 3; carry_v =  3'sd1; end
    else if (s <= -2) begin sum_v = s + 3; carry_v = -3'sd1; end
    else              begin sum_v = s[2:0]; carry_v = 3'sd0; end
    trit_fa = {trit_enc(carry_v), trit_enc(sum_v)};
  endfunction

  function automatic logic has_fault(input [23:0] w);
    has_fault = 1'b0;
    for (int i = 0; i < 12; i++)
      if (w[2*i +: 2] == 2'b11) has_fault = 1'b1;
  endfunction

  function automatic [23:0] trit_neg_w(input [23:0] w);
    for (int i = 0; i < 12; i++) begin
      case (w[2*i +: 2])
        2'b00: trit_neg_w[2*i +: 2] = 2'b10;
        2'b10: trit_neg_w[2*i +: 2] = 2'b00;
        default: trit_neg_w[2*i +: 2] = w[2*i +: 2]; // 01->01, 11->11
      endcase
    end
  endfunction

  // --- 12-trit ripple-carry adder -------------------------------------
  function automatic [23:0] trit_add12(input [23:0] a, input [23:0] b);
    logic [1:0] carry;
    logic [3:0] fa;
    carry = 2'b01; // zero
    for (int i = 0; i < 12; i++) begin
      fa = trit_fa(a[2*i +: 2], b[2*i +: 2], carry);
      carry = fa[3:2];
      trit_add12[2*i +: 2] = fa[1:0];
    end
  endfunction

  // --- main -----------------------------------------------------------
  logic [23:0] add_r, sub_r, neg_r, mul_r;
  logic [23:0] b_neg;
  logic signed [31:0] ai, bi;
  logic        in_fault;

  assign in_fault = has_fault(a_i) | has_fault(b_i);
  assign b_neg = trit_neg_w(b_i);
  assign add_r = trit_add12(a_i, b_i);
  assign sub_r = trit_add12(a_i, b_neg);
  assign neg_r = trit_neg_w(a_i);

  // TMUL: decode to integer, multiply, re-encode low 12 trits (wraparound)
  always_comb begin
    ai = 0; bi = 0;
    for (int i = 0; i < 12; i++) begin
      ai = ai * 3 + trit_val(a_i[2*(11-i) +: 2]);
      bi = bi * 3 + trit_val(b_i[2*(11-i) +: 2]);
    end
  end
  // multiply then wrap into 12-trit range
  logic signed [63:0] prod;
  assign prod = ai * bi;
  function automatic [23:0] int_to_trit12(input logic signed [63:0] v);
    logic signed [63:0] w;
    logic signed [2:0] t;
    w = v % 531441; // 3^12
    if (w > 265720) w = w - 531441;
    if (w < -265720) w = w + 531441;
    for (int i = 0; i < 12; i++) begin
      // balanced digit extraction, LSB first
      logic signed [63:0] q, r;
      q = w / 3; r = w % 3;
      // SystemVerilog % keeps sign of dividend; normalize r to -1..1
      if (r == 2)       begin r = -1; q = q + 1; end
      else if (r == -2) begin r = 1;  q = q - 1; end
      t = r[2:0];
      int_to_trit12[2*i +: 2] = trit_enc(t);
      w = q;
    end
  endfunction
  assign mul_r = int_to_trit12(prod);

  // TCMP: three-way compare -> single trit in result_o[1:0]
  logic [1:0] cmp_r;
  always_comb begin
    if (ai < bi)      cmp_r = 2'b00; // -1
    else if (ai > bi) cmp_r = 2'b10; // +1
    else              cmp_r = 2'b01; // 0
  end

  always_comb begin
    fault_o = in_fault;
    case (op_i)
      3'd0: result_o = add_r;
      3'd1: result_o = sub_r;
      3'd2: result_o = neg_r;
      3'd3: result_o = mul_r;
      3'd4: result_o = {22'b0, cmp_r};
      default: begin result_o = {12{2'b11}}; fault_o = 1'b1; end
    endcase
    if (in_fault) result_o = {12{2'b11}};
  end

endmodule

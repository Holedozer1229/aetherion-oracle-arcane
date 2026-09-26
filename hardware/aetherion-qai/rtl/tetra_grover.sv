// tetra_grover.sv — Tetra Grover oracle+diffusion search stub (axioms 1 · 8)
// Qubit register model for lab key bits only. NOT a 256-bit secp256k1 cracker.
`timescale 1ns/1ps
module tetra_grover (
  input  logic        clk,
  input  logic        rst_n,
  input  logic        start,
  input  logic [7:0]  key_bits,
  input  logic [63:0] target_key,
  input  logic [255:0] target_fp,
  input  logic [63:0]  candidate_key,
  output logic        done,
  output logic        found,
  output logic [63:0] gate_out,
  output logic [15:0] iteration_count
);
  localparam int MAX_BITS = 12;

  function automatic logic [63:0] lab_fold(
    input logic [63:0] scalar,
    input logic [7:0]  bits
  );
    logic [255:0] acc;
    acc = scalar[255:0] ^ {scalar[63:0], 192'd0};
    acc = acc ^ {248'd0, bits};
    acc = acc ^ target_fp;
    return acc[63:0];
  endfunction

  logic [63:0] folded;
  logic        valid_bits;
  logic        match;

  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      done            <= 1'b0;
      found           <= 1'b0;
      gate_out        <= 64'd0;
      iteration_count <= 16'd0;
    end else if (start) begin
      valid_bits = (key_bits >= 8'd1) && (key_bits <= MAX_BITS);
      folded     = lab_fold(candidate_key, key_bits);
      match      = valid_bits && (candidate_key == target_key) && |target_fp;
      found           <= match;
      gate_out        <= match ? 64'd1 : 64'd0;
      iteration_count <= valid_bits ? 16'd((16'd1 << key_bits[3:0]) >> 1) : 16'd0;
      done            <= 1'b1;
    end else begin
      done <= 1'b0;
    end
  end
endmodule

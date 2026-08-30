// qai_core.sv — AQAI Caduceus core (simulation-first SystemVerilog)
`timescale 1ns/1ps
module qai_core (
  input  logic        clk,
  input  logic        rst_n,
  input  logic [31:0] instr,
  input  logic [63:0] rs1_data,
  input  logic [63:0] rs2_data,
  output logic [63:0] rd_data,
  output logic        halt
);
  // Opcode decode (see docs/01-isa.md)
  wire [3:0]  opc = instr[31:28];
  wire [7:0]  fun = instr[27:20];
  wire        is_cad = (opc == 4'hC);

  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      rd_data <= 64'd0;
      halt    <= 1'b0;
    end else if (is_cad) begin
      unique case (fun)
        8'h01: rd_data <= rs1_data ^ {rs2_data[31:0], rs2_data[63:32]}; // BRAID stub
        8'h02: rd_data <= ~rs1_data;                                     // REFLECT stub
        8'h03: rd_data <= rs1_data + rs2_data;                            // SEAL length stub
        8'h05: rd_data <= (rs1_data * 64'h9E3779B97F4A7C15) ^ rs1_data; // TAROT PRNG stub
        8'h0F: begin rd_data <= rd_data; halt <= 1'b1; end
        default: rd_data <= rs1_data;
      endcase
    end
  end
endmodule

// chipset_top.sv — AQAI chipset fabric stub
`timescale 1ns/1ps
module chipset_top (
  input  logic clk,
  input  logic rst_n,
  input  logic [31:0] instr,
  input  logic [63:0] rs1,
  input  logic [63:0] rs2,
  output logic [63:0] rd,
  output logic        halt,
  output logic [63:0] braid_probe
);
  logic [63:0] core_rd;
  qai_core u_core (
    .clk(clk), .rst_n(rst_n), .instr(instr),
    .rs1_data(rs1), .rs2_data(rs2), .rd_data(core_rd), .halt(halt)
  );
  caduceus_alu u_alu (
    .sphinx_i(rs1), .anubis_i(rs2), .braid_o(braid_probe)
  );
  assign rd = core_rd;
endmodule

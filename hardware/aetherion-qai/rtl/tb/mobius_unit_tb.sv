// mobius_unit_tb.sv — verifies mobius_unit against mobius.py vectors.
// Vectors: mobius_vectors.hex, lines "<n_hex> <mu_trit>".
`timescale 1ns/1ps

module mobius_unit_tb;
  logic        clk, rst_n, start;
  logic [15:0] n;
  logic [1:0]  mu;
  logic        valid, busy;

  mobius_unit dut (
    .clk_i(clk), .rst_ni(rst_n), .start_i(start),
    .n_i(n), .mu_o(mu), .valid_o(valid), .busy_o(busy)
  );

  initial clk = 0;
  always #5 clk = ~clk;

  integer fd, rc, n_pass, n_fail, n_vec;
  reg [15:0] fn; reg [1:0] fmu;
  integer timeout;

  initial begin
    rst_n = 0; start = 0; n = 0;
    n_pass = 0; n_fail = 0; n_vec = 0;
    #20; rst_n = 1; #10;

    fd = $fopen("mobius_vectors.hex", "r");
    if (fd == 0) begin $display("FATAL: cannot open mobius_vectors.hex"); $finish; end
    while (!$feof(fd)) begin
      rc = $fscanf(fd, "%h %d\n", fn, fmu);
      if (rc != 2) continue;
      n = fn;
      @(posedge clk); start = 1;
      @(posedge clk); start = 0;
      // wait for valid with timeout
      timeout = 0;
      while (!valid && timeout < 500) begin @(posedge clk); timeout++; end
      n_vec++;
      if (timeout >= 500) begin
        $display("FAIL n=%0d: timeout", fn); n_fail++;
      end else if (mu !== fmu) begin
        $display("FAIL n=%0d: got=%b exp=%b", fn, mu, fmu); n_fail++;
      end else n_pass++;
      @(posedge clk); // let it return to idle
    end
    $fclose(fd);

    // n=0 -> μ=0 (defined)
    n = 16'd0;
    @(posedge clk); start = 1; @(posedge clk); start = 0;
    timeout = 0;
    while (!valid && timeout < 500) begin @(posedge clk); timeout++; end
    n_vec++;
    if (mu !== 2'b01) begin $display("FAIL n=0: got=%b exp=01", mu); n_fail++; end
    else n_pass++;

    $display("mobius_unit_tb: %0d/%0d passed, %0d failed", n_pass, n_vec, n_fail);
    if (n_fail == 0) $display("ALL TESTS PASS");
    else $display("FAILURES PRESENT");
    $finish;
  end
endmodule

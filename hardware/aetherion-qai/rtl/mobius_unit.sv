// mobius_unit.sv — Möbius function μ(n) -> trit (Aetherion RPU)
// Computes μ(n) for 16-bit n by trial division against a hardwired prime ROM.
// Output is a native trit: 00=-1, 01=0, 10=+1. (μ(n) IS ternary.)
//
// Algorithm (mirrors ternary/mobius.py):
//   par = 0; sqf = 1; temp = n
//   for each prime p <= 251:
//     if temp % p == 0:
//       cnt = 0; while temp % p == 0: temp /= p; cnt++
//       if cnt >= 2: sqf = 0
//       par ^= 1
//     if temp == 1: break
//   if temp > 1: par ^= 1        // remaining prime factor
//   μ = sqf ? (par ? -1 : +1) : 0
//
// Sequential: one prime per clock. 54 primes max -> <= 54 cycles + overhead.
// `timescale 1ns/1ps

module mobius_unit (
  input  logic        clk_i,
  input  logic        rst_ni,     // active-low reset
  input  logic        start_i,    // pulse to begin
  input  logic [15:0] n_i,        // 1..65535 (n=0 -> μ=0, defined)
  output logic [1:0]  mu_o,       // trit: 00=-1, 01=0, 10=+1
  output logic        valid_o,    // strobe when mu_o valid
  output logic        busy_o
);

  // Prime ROM: primes <= 251 (sqrt(65535) < 256). 54 entries.
  function automatic [7:0] prime_rom(input [5:0] idx);
    case (idx)
      6'd0:  prime_rom = 8'd2;   6'd1:  prime_rom = 8'd3;
      6'd2:  prime_rom = 8'd5;   6'd3:  prime_rom = 8'd7;
      6'd4:  prime_rom = 8'd11;  6'd5:  prime_rom = 8'd13;
      6'd6:  prime_rom = 8'd17;  6'd7:  prime_rom = 8'd19;
      6'd8:  prime_rom = 8'd23;  6'd9:  prime_rom = 8'd29;
      6'd10: prime_rom = 8'd31;  6'd11: prime_rom = 8'd37;
      6'd12: prime_rom = 8'd41;  6'd13: prime_rom = 8'd43;
      6'd14: prime_rom = 8'd47;  6'd15: prime_rom = 8'd53;
      6'd16: prime_rom = 8'd59;  6'd17: prime_rom = 8'd61;
      6'd18: prime_rom = 8'd67;  6'd19: prime_rom = 8'd71;
      6'd20: prime_rom = 8'd73;  6'd21: prime_rom = 8'd79;
      6'd22: prime_rom = 8'd83;  6'd23: prime_rom = 8'd89;
      6'd24: prime_rom = 8'd97;  6'd25: prime_rom = 8'd101;
      6'd26: prime_rom = 8'd103; 6'd27: prime_rom = 8'd107;
      6'd28: prime_rom = 8'd109; 6'd29: prime_rom = 8'd113;
      6'd30: prime_rom = 8'd127; 6'd31: prime_rom = 8'd131;
      6'd32: prime_rom = 8'd137; 6'd33: prime_rom = 8'd139;
      6'd34: prime_rom = 8'd149; 6'd35: prime_rom = 8'd151;
      6'd36: prime_rom = 8'd157; 6'd37: prime_rom = 8'd163;
      6'd38: prime_rom = 8'd167; 6'd39: prime_rom = 8'd173;
      6'd40: prime_rom = 8'd179; 6'd41: prime_rom = 8'd181;
      6'd42: prime_rom = 8'd191; 6'd43: prime_rom = 8'd193;
      6'd44: prime_rom = 8'd197; 6'd45: prime_rom = 8'd199;
      6'd46: prime_rom = 8'd211; 6'd47: prime_rom = 8'd223;
      6'd48: prime_rom = 8'd227; 6'd49: prime_rom = 8'd229;
      6'd50: prime_rom = 8'd233; 6'd51: prime_rom = 8'd239;
      6'd52: prime_rom = 8'd241; 6'd53: prime_rom = 8'd251;
      default: prime_rom = 8'd0;
    endcase
  endfunction

  typedef enum logic [1:0] { S_IDLE, S_DIV, S_DONE } state_t;
  state_t state, next_state;

  logic [15:0] temp, temp_next;
  logic [5:0]  pidx, pidx_next;
  logic        par, par_next;
  logic        sqf, sqf_next;
  logic [1:0]  mu_r;

  assign busy_o = (state != S_IDLE);

  always_ff @(posedge clk_i or negedge rst_ni) begin
    if (!rst_ni) begin
      state <= S_IDLE;
      temp  <= 16'd0;
      pidx  <= 6'd0;
      par   <= 1'b0;
      sqf   <= 1'b1;
      mu_r  <= 2'b01;
    end else begin
      state <= next_state;
      temp  <= temp_next;
      pidx  <= pidx_next;
      par   <= par_next;
      sqf   <= sqf_next;
      if (next_state == S_DONE) begin
        // encode trit: sqf ? (par ? -1 : +1) : 0
        if (!sqf_next)      mu_r <= 2'b01; // 0
        else if (par_next)  mu_r <= 2'b00; // -1
        else                mu_r <= 2'b10; // +1
      end
    end
  end

  always_comb begin
    next_state = state;
    temp_next  = temp;
    pidx_next  = pidx;
    par_next   = par;
    sqf_next   = sqf;
    valid_o    = 1'b0;

    case (state)
      S_IDLE: begin
        if (start_i) begin
          if (n_i == 16'd0) begin
            // μ(0) defined as 0
            sqf_next = 1'b0;
            next_state = S_DONE;
          end else if (n_i == 16'd1) begin
            // μ(1) = +1
            par_next = 1'b0; sqf_next = 1'b1;
            next_state = S_DONE;
          end else begin
            temp_next = n_i;
            pidx_next = 6'd0;
            par_next  = 1'b0;
            sqf_next  = 1'b1;
            next_state = S_DIV;
          end
        end
      end

      S_DIV: begin
        // one prime per cycle; inner while-loop unrolled combinationally
        logic [15:0] t;
        logic [7:0]  p;
        logic        hit;
        int cnt;
        t = temp;
        p = prime_rom(pidx);
        hit = 1'b0;
        cnt = 0;
        // divide out p as many times as it goes (p <= 251, temp <= 65535:
        // max 16 divisions for p=2, bounded — synthesis unrolls)
        for (int k = 0; k < 16; k++) begin
          if (t % p == 0 && t != 0) begin
            t = t / p;
            cnt = cnt + 1;
            hit = 1'b1;
          end
        end
        temp_next = t;
        if (hit) begin
          par_next = par ^ 1'b1;
          if (cnt >= 2) sqf_next = 1'b0;
        end
        // early exit: temp reduced to 1, or prime exceeds sqrt(temp)
        if (t == 16'd1 || pidx == 6'd53 || p * p > t) begin
          // remaining temp > 1 is a prime factor
          if (t != 16'd1) par_next = par_next ^ 1'b1;
          next_state = S_DONE;
        end else begin
          pidx_next = pidx + 6'd1;
        end
      end

      S_DONE: begin
        valid_o = 1'b1;
        next_state = S_IDLE;
      end
    endcase
  end

  assign mu_o = mu_r;

endmodule

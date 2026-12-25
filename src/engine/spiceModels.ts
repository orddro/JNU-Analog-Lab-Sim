/**
 * SPICE model library for the analog lab simulator.
 *
 * Contains the discrete transistor / diode models as well as behavioural
 * op-amp macro models used by the netlist builder.  The macro models are
 * written for ngspice (B sources, tanh soft limiting) so they converge
 * robustly even with large feedback networks.
 */
export const SPICE_MODELS: string = `
* ===== Analog Lab Sim - SPICE model library =====
*
* --- 2N3904 NPN BJT (and its slightly mismatched differential-pair twin) ---
.model Q2N3904 NPN(IS=6.734f XTI=3 EG=1.11 VAF=74.03 BF=220 NE=1.259 ISE=6.734f IKF=66.78m XTB=1.5 BR=0.7371 NC=2 ISC=0 IKR=0 RC=1 CJC=3.638p MJC=0.3085 VJC=0.75 FC=0.5 CJE=4.493p MJE=0.2593 VJE=0.75 TR=239.5n TF=301.2p ITF=0.4 VTF=4 XTF=2 RB=10)
.model Q2N3904_B NPN(IS=6.734f XTI=3 EG=1.11 VAF=74.03 BF=202 NE=1.259 ISE=6.734f IKF=66.78m XTB=1.5 BR=0.7371 NC=2 ISC=0 IKR=0 RC=1 CJC=3.638p MJC=0.3085 VJC=0.75 FC=0.5 CJE=4.493p MJE=0.2593 VJE=0.75 TR=239.5n TF=301.2p ITF=0.4 VTF=4 XTF=2 RB=10)
*
* --- Zener diodes & LED ---
.model D1N4734A D(IS=1e-14 N=1.05 BV=5.6 IBV=10m RS=5)
.model D1N4735A D(IS=1e-14 N=1.05 BV=6.2 IBV=10m RS=5)
.model DLED D(IS=1e-20 N=2.0 RS=10)
*
* --- LM324 single unit: 2Meg input, GBW ~1MHz, output Vee+0.15 .. Vcc-1.45, Rout 50 ---
* G source + 1k/159n dominant pole sets GBW = gm/(2*pi*C) ~ 1MHz.
* B source performs a smooth (tanh) rail clamp; with Vcc-Vee < 1V the output goes to ~0.
.subckt LM324_UNIT inp inm vcc vee out
Rin inp inm 2Meg
G1 0 n1 inp inm 1
R1 n1 0 1k
C1 n1 0 159n
B1 outint 0 V = (V(vcc)-V(vee) < 1) ? 0 : (V(vcc)+V(vee)-1.3)/2 + (V(vcc)-V(vee)-1.6)/2*tanh(3*(V(n1)-(V(vcc)+V(vee)-1.3)/2)/max(0.01,V(vcc)-V(vee)-1.6))
Rout outint out 50
.ends LM324_UNIT
*
* --- TL084 single unit: JFET high-Z input 100Meg, GBW ~3MHz, output Vee+1.5 .. Vcc-1.5, Rout 50 ---
* G source + 1k/53n dominant pole sets GBW = gm/(2*pi*C) ~ 3MHz.
.subckt TL084_UNIT inp inm vcc vee out
Rin inp inm 100Meg
G1 0 n1 inp inm 1
R1 n1 0 1k
C1 n1 0 53n
B1 outint 0 V = (V(vcc)-V(vee) < 1) ? 0 : (V(vcc)+V(vee))/2 + (V(vcc)-V(vee)-3)/2*tanh(3*(V(n1)-(V(vcc)+V(vee))/2)/max(0.01,V(vcc)-V(vee)-3))
Rout outint out 50
.ends TL084_UNIT
`

export default SPICE_MODELS

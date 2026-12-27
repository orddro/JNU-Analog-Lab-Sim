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
.model D_OPCLAMP D(IS=1e-12 N=0.5 RS=1)
*
* --- LM324 single unit: 2Meg input, GBW ~1MHz, SR ~1.5V/us, output Vee+0.15 .. Vcc-1.45, Rout 50 ---
* Saturating diff-pair transconductance (gm=1mS, Imax=240uA) into 10Meg//159pF dominant pole
* with rail-clamped internal node n1 to prevent open-loop comparator integrator windup.
.subckt LM324_UNIT inp inm vcc vee out
Rin inp inm 2Meg
B_gm 0 n1 I = 240u*tanh(4.17*(V(inp)-V(inm)))
R1 n1 0 10Meg
C1 n1 0 159p
B_vhi vhi 0 V = (V(vcc)-V(vee) < 1) ? 0 : V(vcc)-1.45-0.25
B_vlo vlo 0 V = (V(vcc)-V(vee) < 1) ? 0 : V(vee)+0.15+0.25
D_hi n1 vhi D_OPCLAMP
D_lo vlo n1 D_OPCLAMP
B1 outint 0 V = (V(vcc)-V(vee) < 1) ? 0 : V(n1)
Rout outint out 50
.ends LM324_UNIT
*
* --- TL084 single unit: JFET high-Z input 100Meg, GBW ~3MHz, SR ~13V/us, output Vee+1.5 .. Vcc-1.5, Rout 50 ---
* Saturating JFET diff-pair transconductance (gm=1mS, Imax=700uA) into 10Meg//53pF dominant pole
* with rail-clamped internal node n1 to prevent open-loop comparator integrator windup.
.subckt TL084_UNIT inp inm vcc vee out
Rin inp inm 100Meg
B_gm 0 n1 I = 700u*tanh(1.43*(V(inp)-V(inm)))
R1 n1 0 10Meg
C1 n1 0 53p
B_vhi vhi 0 V = (V(vcc)-V(vee) < 1) ? 0 : V(vcc)-1.5-0.265
B_vlo vlo 0 V = (V(vcc)-V(vee) < 1) ? 0 : V(vee)+1.5+0.265
D_hi n1 vhi D_OPCLAMP
D_lo vlo n1 D_OPCLAMP
B1 outint 0 V = (V(vcc)-V(vee) < 1) ? 0 : V(n1)
Rout outint out 50
.ends TL084_UNIT
`

export default SPICE_MODELS

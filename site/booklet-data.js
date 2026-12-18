/* Physics data booklet (IB Diploma Programme, first assessment 2025): equations as LaTeX, constants with
 * numeric values for the calculator. Transcribed for quick reference; the printed booklet is authoritative.
 * Each subtopic lists its standard-level (sl) and additional higher-level (hl) equations. An entry is either a
 * LaTeX string or { group: "caption", eqs: [...] } for a captioned set shown side by side.
 */
(function (root) {
  "use strict";
  var T = function (s) { return "\\text{" + s + "}"; };
  root.QBookletData = {
    title: "Physics data booklet",
    edition: "First assessment 2025",

    // name, symbol (TeX), value (TeX), unit (TeX), calc: value for the calculator (expression text)
    constants: [
      { name: "Acceleration of free fall (Earth’s surface)", sym: "g", value: "9.8", unit: "m\\,s^{-2}", calc: "9.8", kw: "gravity" },
      { name: "Gravitational constant", sym: "G", value: "6.67\\times10^{-11}", unit: "N\\,m^{2}\\,kg^{-2}", calc: "6.67ᴇ−11" },
      { name: "Avogadro constant", sym: "N_\\text{A}", value: "6.02\\times10^{23}", unit: "mol^{-1}", calc: "6.02ᴇ23" },
      { name: "Gas constant", sym: "R", value: "8.31", unit: "J\\,K^{-1}\\,mol^{-1}", calc: "8.31" },
      { name: "Boltzmann constant", sym: "k_\\text{B}", value: "1.38\\times10^{-23}", unit: "J\\,K^{-1}", calc: "1.38ᴇ−23" },
      { name: "Stefan–Boltzmann constant", sym: "\\sigma", value: "5.67\\times10^{-8}", unit: "W\\,m^{-2}\\,K^{-4}", calc: "5.67ᴇ−8" },
      { name: "Coulomb constant", sym: "k", value: "8.99\\times10^{9}", unit: "N\\,m^{2}\\,C^{-2}", calc: "8.99ᴇ9" },
      { name: "Permittivity of free space", sym: "\\varepsilon_0", value: "8.85\\times10^{-12}", unit: "C^{2}\\,N^{-1}\\,m^{-2}", calc: "8.85ᴇ−12" },
      { name: "Permeability of free space", sym: "\\mu_0", value: "4\\pi\\times10^{-7}", unit: "T\\,m\\,A^{-1}", calc: "4π×1ᴇ−7" },
      { name: "Speed of light in vacuum", sym: "c", value: "3.00\\times10^{8}", unit: "m\\,s^{-1}", calc: "3.00ᴇ8" },
      { name: "Planck constant", sym: "h", value: "6.63\\times10^{-34}", unit: "J\\,s", calc: "6.63ᴇ−34" },
      { name: "Elementary charge", sym: "e", value: "1.60\\times10^{-19}", unit: "C", calc: "1.60ᴇ−19", kw: "electron charge eV" },
      { name: "Electron rest mass", sym: "m_\\text{e}", value: "9.110\\times10^{-31}\\ \\text{kg} = 0.000549\\ \\text{u} = 0.511\\ \\text{MeV}\\,c^{-2}", unit: "", calc: "9.110ᴇ−31" },
      { name: "Proton rest mass", sym: "m_\\text{p}", value: "1.673\\times10^{-27}\\ \\text{kg} = 1.007276\\ \\text{u} = 938\\ \\text{MeV}\\,c^{-2}", unit: "", calc: "1.673ᴇ−27" },
      { name: "Neutron rest mass", sym: "m_\\text{n}", value: "1.675\\times10^{-27}\\ \\text{kg} = 1.008665\\ \\text{u} = 940\\ \\text{MeV}\\,c^{-2}", unit: "", calc: "1.675ᴇ−27" },
      { name: "Unified atomic mass unit", sym: "\\text{u}", value: "1.661\\times10^{-27}\\ \\text{kg} = 931.5\\ \\text{MeV}\\,c^{-2}", unit: "", calc: "1.661ᴇ−27" },
      { name: "Solar constant", sym: "S", value: "1.36\\times10^{3}", unit: "W\\,m^{-2}", calc: "1.36ᴇ3" },
      { name: "Fermi radius", sym: "R_0", value: "1.20\\times10^{-15}", unit: "m", calc: "1.20ᴇ−15" }
    ],

    // prefix, abbreviation, power of ten
    prefixes: [
      ["peta", "P", 15], ["tera", "T", 12], ["giga", "G", 9], ["mega", "M", 6], ["kilo", "k", 3], ["hecto", "h", 2],
      ["deca", "da", 1], ["deci", "d", -1], ["centi", "c", -2], ["milli", "m", -3], ["micro", "\\mu", -6], ["nano", "n", -9],
      ["pico", "p", -12], ["femto", "f", -15]
    ],

    // TeX; calc entries also appear in the calculator's constant list
    conversions: [
      { tex: "1\\ \\text{radian (rad)} \\equiv \\frac{180^\\circ}{\\pi}" },
      { tex: "\\text{Temperature (K)} = \\text{temperature (}^\\circ\\text{C)} + 273" },
      { tex: "1\\ \\text{light year (ly)} = 9.46\\times10^{15}\\ \\text{m}", name: "Light year (m)", sym: "\\text{ly}", calc: "9.46ᴇ15" },
      { tex: "1\\ \\text{parsec (pc)} = 3.26\\ \\text{ly}", name: "Parsec (ly)", sym: "\\text{pc}", calc: "3.26" },
      { tex: "1\\ \\text{astronomical unit (AU)} = 1.50\\times10^{11}\\ \\text{m}", name: "Astronomical unit (m)", sym: "\\text{AU}", calc: "1.50ᴇ11" },
      { tex: "1\\ \\text{kilowatt-hour (kWh)} = 3.60\\times10^{6}\\ \\text{J}", name: "Kilowatt-hour (J)", sym: "\\text{kWh}", calc: "3.60ᴇ6" },
      { tex: "hc = 1.99\\times10^{-25}\\ \\text{J\\,m} = 1.24\\times10^{-6}\\ \\text{eV\\,m}", name: "hc (J m)", sym: "hc", calc: "1.99ᴇ−25" }
    ],

    maths: [
      { name: "Area of a triangle", tex: "A = \\tfrac{1}{2}(bh)", note: "b is the base, h is the height" },
      { name: "Area of a circle", tex: "A = \\pi r^2", note: "r is the radius" },
      { name: "Circumference of a circle", tex: "C = 2\\pi r" },
      { name: "Volume of a cuboid", tex: "V = lwh", note: "l is the length, w is the width, h is the height" },
      { name: "Volume of a cylinder", tex: "V = \\pi r^2 h" },
      { name: "Volume of a prism", tex: "V = Ah", note: "A is the area of cross-section" },
      { name: "Volume of a sphere", tex: "V = \\tfrac{4}{3}\\pi r^3" },
      { name: "Area of the curved surface of a cylinder", tex: "A = 2\\pi rh" },
      { name: "Vectors", tex: "A_\\text{H} = A\\cos\\theta \\qquad A_\\text{V} = A\\sin\\theta", figure: "vector" },
      { name: "Trigonometric relationships", tex: "\\tan\\theta = \\frac{\\sin\\theta}{\\cos\\theta} \\qquad \\sin^2\\theta + \\cos^2\\theta = 1" }
    ],

    uncertainties: [
      ["y = a \\pm b", "\\Delta y = \\Delta a + \\Delta b"],
      ["y = \\frac{ab}{c}", "\\frac{\\Delta y}{y} = \\frac{\\Delta a}{a} + \\frac{\\Delta b}{b} + \\frac{\\Delta c}{c}"],
      ["y = a^n", "\\frac{\\Delta y}{y} = \\left|n\\frac{\\Delta a}{a}\\right|"]
    ],

    themes: [
      { code: "A", name: "Space, time and motion", subs: [
        { code: "A.1", name: "Kinematics", kw: "suvat displacement velocity acceleration motion",
          sl: ["s = \\frac{u+v}{2}\\,t", "v = u + at", "s = ut + \\tfrac{1}{2}at^2", "v^2 = u^2 + 2as"] },
        { code: "A.2", name: "Forces and momentum", kw: "friction drag stokes buoyancy upthrust weight hooke spring impulse newton circular centripetal",
          sl: ["F_\\text{f} \\le \\mu_\\text{s} F_\\text{N}", "F_\\text{f} = \\mu_\\text{d} F_\\text{N}", "F_\\text{H} = -kx",
            "F_\\text{d} = 6\\pi\\eta rv", "F_\\text{b} = \\rho Vg", "F_\\text{g} = mg", "p = mv", "J = F\\Delta t",
            "F = ma = \\frac{\\Delta p}{\\Delta t}", "a = \\frac{v^2}{r} = \\omega^2 r = \\frac{4\\pi^2 r}{T^2}",
            "v = \\frac{2\\pi r}{T} = \\omega r"] },
        { code: "A.3", name: "Work, energy and power", kw: "kinetic potential elastic efficiency",
          sl: ["W = Fs\\cos\\theta", "E_\\text{k} = \\tfrac{1}{2}mv^2 = \\frac{p^2}{2m}", "\\Delta E_\\text{p} = mg\\Delta h",
            "E_\\text{H} = \\tfrac{1}{2}k\\Delta x^2", "P = \\frac{\\Delta W}{\\Delta t} = Fv",
            "\\eta = \\frac{" + T("useful work out") + "}{" + T("total work in") + "} = \\frac{" + T("useful power out") + "}{" + T("total power in") + "}"] },
        { code: "A.4", name: "Rigid body mechanics", kw: "torque moment angular rotation inertia",
          hl: ["\\tau = Fr\\sin\\theta", "\\Delta\\theta = \\frac{\\omega_\\text{f} + \\omega_\\text{i}}{2}\\,t", "\\omega_\\text{f} = \\omega_\\text{i} + \\alpha t",
            "\\Delta\\theta = \\omega_\\text{i}t + \\tfrac{1}{2}\\alpha t^2", "\\omega_\\text{f}^2 = \\omega_\\text{i}^2 + 2\\alpha\\Delta\\theta",
            "I = \\Sigma mr^2", "\\tau = I\\alpha", "L = I\\omega", "\\Delta L = \\tau\\Delta t", "\\Delta L = \\Delta(I\\omega)",
            "E_\\text{k} = \\tfrac{1}{2}I\\omega^2 = \\frac{L^2}{2I}"] },
        { code: "A.5", name: "Galilean and special relativity", kw: "lorentz gamma time dilation length contraction spacetime interval",
          hl: ["x' = x - vt", "t' = t", "u' = u - v",
            "x' = \\gamma(x - vt)\\quad " + T("where ") + "\\gamma = \\frac{1}{\\sqrt{1 - \\frac{v^2}{c^2}}}",
            "t' = \\gamma\\left(t - \\frac{vx}{c^2}\\right)", "u' = \\frac{u - v}{1 - \\frac{uv}{c^2}}",
            "(\\Delta s)^2 = (c\\Delta t)^2 - \\Delta x^2", "\\Delta t = \\gamma\\Delta t_0", "L = \\frac{L_0}{\\gamma}",
            "\\tan\\theta = \\frac{v}{c}"] }
      ] },
      { code: "B", name: "The particulate nature of matter", subs: [
        { code: "B.1", name: "Thermal energy transfers", kw: "density specific heat latent conduction radiation stefan wien luminosity brightness",
          sl: ["\\rho = \\frac{m}{V}", "\\overline{E}_\\text{k} = \\tfrac{3}{2}k_\\text{B}T", "Q = mc\\Delta T", "Q = mL",
            "\\frac{\\Delta Q}{\\Delta t} = -kA\\frac{\\Delta T}{\\Delta x}", "L = \\sigma AT^4", "b = \\frac{L}{4\\pi d^2}",
            "\\lambda_\\text{max}T = 2.9\\times10^{-3}\\ \\text{m\\,K}"] },
        { code: "B.2", name: "Greenhouse effect", kw: "emissivity albedo",
          sl: [T("emissivity") + " = \\frac{" + T("power radiated per unit area") + "}{\\sigma T^4}",
            T("albedo") + " = \\frac{" + T("total scattered power") + "}{" + T("total incident power") + "}"] },
        { code: "B.3", name: "Gas laws", kw: "pressure ideal gas moles kinetic theory internal energy",
          sl: ["P = \\frac{F}{A}", "n = \\frac{N}{N_\\text{A}}", "\\frac{PV}{T} = " + T("constant"), "PV = nRT = Nk_\\text{B}T",
            "P = \\tfrac{1}{3}\\rho v^2", "U = \\tfrac{3}{2}nRT = \\tfrac{3}{2}Nk_\\text{B}T"] },
        { code: "B.4", name: "Thermodynamics", kw: "first law entropy adiabatic carnot efficiency heat engine",
          hl: ["Q = \\Delta U + W", "W = P\\Delta V", "\\Delta U = \\tfrac{3}{2}nR\\Delta T = \\tfrac{3}{2}Nk_\\text{B}\\Delta T",
            "\\Delta S = \\frac{\\Delta Q}{T}", "S = k_\\text{B}\\ln\\Omega", "PV^{\\frac{5}{3}} = " + T("constant"),
            "\\eta = \\frac{" + T("useful work") + "}{" + T("input energy") + "}", "\\eta_\\text{Carnot} = 1 - \\frac{T_\\text{c}}{T_\\text{h}}"] },
        { code: "B.5", name: "Current and circuits", kw: "resistance resistivity ohm power series parallel emf internal resistance",
          sl: ["I = \\frac{\\Delta q}{\\Delta t}", "V = \\frac{W}{q}", "R = \\frac{V}{I}", "\\rho = \\frac{RA}{L}",
            "P = IV = I^2R = \\frac{V^2}{R}",
            { group: "Series circuits", eqs: ["I = I_1 = I_2 = \\dots", "V = V_1 + V_2 + \\dots", "R_\\text{s} = R_1 + R_2 + \\dots"] },
            { group: "Parallel circuits", eqs: ["I = I_1 + I_2 + \\dots", "V = V_1 = V_2 = \\dots", "\\frac{1}{R_\\text{p}} = \\frac{1}{R_1} + \\frac{1}{R_2} + \\dots"] },
            "\\varepsilon = I(R + r)"] }
      ] },
      { code: "C", name: "Wave behaviour", subs: [
        { code: "C.1", name: "Simple harmonic motion", kw: "shm pendulum spring oscillation period",
          sl: ["a = -\\omega^2 x", "T = \\frac{1}{f} = \\frac{2\\pi}{\\omega}", "T = 2\\pi\\sqrt{\\frac{m}{k}}", "T = 2\\pi\\sqrt{\\frac{l}{g}}"],
          hl: ["x = x_0\\sin(\\omega t + \\phi)", "v = \\omega x_0\\cos(\\omega t + \\phi)", "v = \\pm\\omega\\sqrt{x_0^2 - x^2}",
            "E_\\text{T} = \\tfrac{1}{2}m\\omega^2 x_0^2", "E_\\text{p} = \\tfrac{1}{2}m\\omega^2 x^2"] },
        { code: "C.2", name: "Wave model", kw: "wave speed frequency wavelength",
          sl: ["v = f\\lambda = \\frac{\\lambda}{T}"] },
        { code: "C.3", name: "Wave phenomena", kw: "refraction snell interference path difference double slit diffraction grating single slit",
          sl: ["\\frac{n_1}{n_2} = \\frac{\\sin\\theta_2}{\\sin\\theta_1} = \\frac{v_2}{v_1}",
            T("Constructive interference: path difference") + " = n\\lambda",
            T("Destructive interference: path difference") + " = \\left(n + \\tfrac{1}{2}\\right)\\lambda",
            "s = \\frac{\\lambda D}{d}"],
          hl: ["\\theta = \\frac{\\lambda}{b}", "n\\lambda = d\\sin\\theta"] },
        { code: "C.4", name: "Standing waves and resonance", kw: "harmonics nodes antinodes", none: true },
        { code: "C.5", name: "Doppler effect", kw: "redshift moving source observer",
          sl: ["\\frac{\\Delta f}{f} = \\frac{\\Delta\\lambda}{\\lambda} \\approx \\frac{v}{c}"],
          hl: [T("Moving source: ") + "f' = f\\left(\\frac{v}{v \\pm u_\\text{s}}\\right)",
            T("Moving observer: ") + "f' = f\\left(\\frac{v \\pm u_\\text{o}}{v}\\right)"] }
      ] },
      { code: "D", name: "Fields", subs: [
        { code: "D.1", name: "Gravitational fields", kw: "newton gravitation field strength potential escape orbital",
          sl: ["F = G\\frac{m_1 m_2}{r^2}", "g = \\frac{F}{m} = G\\frac{M}{r^2}"],
          hl: ["E_\\text{p} = -G\\frac{m_1 m_2}{r}", "V_\\text{g} = -G\\frac{M}{r}", "g = -\\frac{\\Delta V_\\text{g}}{\\Delta r}",
            "W = m\\Delta V_\\text{g}", "v_\\text{esc} = \\sqrt{\\frac{2GM}{r}}", "v_\\text{orbital} = \\sqrt{\\frac{GM}{r}}"] },
        { code: "D.2", name: "Electric and magnetic fields", kw: "coulomb electric field strength potential",
          sl: ["F = k\\frac{q_1 q_2}{r^2}\\quad " + T("where ") + "k = \\frac{1}{4\\pi\\varepsilon_0}", "E = \\frac{F}{q}", "E = \\frac{V}{d}"],
          hl: ["E_\\text{p} = k\\frac{q_1 q_2}{r}", "V_\\text{e} = \\frac{kQ}{r}", "E = -\\frac{\\Delta V_\\text{e}}{\\Delta r}", "W = q\\Delta V_\\text{e}"] },
        { code: "D.3", name: "Motion in electromagnetic fields", kw: "magnetic force charge wire current",
          sl: ["F = qvB\\sin\\theta", "F = BIL\\sin\\theta", "\\frac{F}{L} = \\mu_0\\frac{I_1 I_2}{2\\pi r}"] },
        { code: "D.4", name: "Induction", kw: "flux faraday lenz emf",
          hl: ["\\Phi = BA\\cos\\theta", "\\varepsilon = -N\\frac{\\Delta\\Phi}{\\Delta t}", "\\varepsilon = BvL"] }
      ] },
      { code: "E", name: "Nuclear and quantum physics", subs: [
        { code: "E.1", name: "Structure of the atom", kw: "photon energy bohr nuclear radius hydrogen",
          sl: ["E = hf"],
          hl: ["R = R_0 A^{\\frac{1}{3}}", "E = -\\frac{13.6}{n^2}\\ \\text{eV}", "mvr = \\frac{nh}{2\\pi}"] },
        { code: "E.2", name: "Quantum physics", kw: "photoelectric work function de broglie compton",
          hl: ["E_\\text{max} = hf - \\Phi", "\\lambda = \\frac{h}{p}",
            "\\lambda_\\text{f} - \\lambda_\\text{i} = \\Delta\\lambda = \\frac{h}{m_\\text{e}c}(1 - \\cos\\theta)"] },
        { code: "E.3", name: "Radioactive decay", kw: "mass energy half-life decay constant activity",
          sl: ["E = mc^2"],
          hl: ["N = N_0 e^{-\\lambda t}", "A = \\lambda N = \\lambda N_0 e^{-\\lambda t}", "T_{\\frac{1}{2}} = \\frac{\\ln 2}{\\lambda}"] },
        { code: "E.4", name: "Fission", kw: "chain reaction", none: true },
        { code: "E.5", name: "Fusion and stars", kw: "parsec parallax stellar",
          sl: ["d\\ (\\text{parsec}) = \\frac{1}{p\\ (\\text{arc-second})}"] }
      ] }
    ],

    // Circuit symbols as SVG bodies in a 120 x 60 box (stroke = currentColor)
    symbols: [
      { name: "Cell", svg: '<path d="M8 30H52M68 30H112"/><path d="M52 12V48" /><path d="M64 21V39" stroke-width="5"/>' },
      { name: "Battery", svg: '<path d="M4 30H30M90 30H116"/><path d="M30 12V48M76 12V48"/><path d="M40 21V39M86 21V39" stroke-width="5"/><path d="M44 30H72" stroke-dasharray="2 4"/>' },
      { name: "Switch", svg: '<path d="M8 26H48L80 42M84 26H112"/><circle cx="48" cy="26" r="2" fill="currentColor"/><circle cx="84" cy="26" r="2" fill="currentColor"/>' },
      { name: "Voltmeter", svg: '<path d="M6 30H40M80 30H114"/><circle cx="60" cy="30" r="20"/><text x="60" y="37" text-anchor="middle" font-size="20" fill="currentColor" stroke="none">V</text>' },
      { name: "Ammeter", svg: '<path d="M6 30H40M80 30H114"/><circle cx="60" cy="30" r="20"/><text x="60" y="37" text-anchor="middle" font-size="20" fill="currentColor" stroke="none">A</text>' },
      { name: "Resistor", svg: '<path d="M8 30H32M88 30H112"/><rect x="32" y="22" width="56" height="16"/>' },
      { name: "Variable resistor", svg: '<path d="M8 30H32M88 30H112"/><rect x="32" y="22" width="56" height="16"/><path d="M38 54L84 8"/><path d="M84 8L75 11M84 8L81 17"/>' },
      { name: "Light-dependent resistor (LDR)", svg: '<path d="M8 38H32M88 38H112"/><rect x="32" y="30" width="56" height="16"/><path d="M30 4L48 24M42 2L60 22"/><path d="M48 24L39 21M48 24L45 15M60 22L51 19M60 22L57 13"/>' },
      { name: "Thermistor", svg: '<path d="M8 30H32M88 30H112"/><rect x="32" y="22" width="56" height="16"/><path d="M30 50L80 10H94"/>' },
      { name: "Potentiometer", svg: '<path d="M8 38H32M88 38H112"/><rect x="32" y="30" width="56" height="16"/><path d="M60 4V28"/><path d="M60 29L55 20H65Z" fill="currentColor"/>' },
      { name: "Lamp", svg: '<path d="M6 30H42M78 30H114"/><circle cx="60" cy="30" r="18"/><path d="M47.3 17.3L72.7 42.7M72.7 17.3L47.3 42.7"/>' },
      { name: "Light-emitting diode (LED)", svg: '<path d="M6 40H46M74 40H114"/><path d="M46 26V54L74 40Z"/><path d="M74 26V54"/><path d="M70 20L86 4M82 24L98 8"/><path d="M86 4L77 6M86 4L84 13M98 8L89 10M98 8L96 17"/>' },
      { name: "Heating element", svg: '<path d="M6 30H28M92 30H114"/><rect x="28" y="22" width="64" height="16"/><path d="M44 22V38M60 22V38M76 22V38"/>' },
      { name: "Motor", svg: '<path d="M6 30H40M80 30H114"/><circle cx="60" cy="30" r="20"/><text x="60" y="37" text-anchor="middle" font-size="20" fill="currentColor" stroke="none">M</text>' },
      { name: "Earth (ground)", svg: '<path d="M60 2V36M40 36H80M47 44H73M54 52H66"/>' }
    ],

    // Electromagnetic spectrum: bands by wavelength (log10 of metres); boundaries are approximate
    spectrum: [
      { name: "γ rays", from: -16, to: -11 }, { name: "X-rays", from: -11, to: -8 }, { name: "UV", from: -8, to: -6.4 },
      { name: "visible", from: -6.4, to: -6.15, visible: true }, { name: "IR", from: -6.15, to: -3 },
      { name: "microwaves", from: -3, to: -1 }, { name: "radio waves", from: -1, to: 8 }
    ]
  };
})(typeof window !== "undefined" ? window : globalThis);

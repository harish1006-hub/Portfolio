export const profile = {
  name: 'Harish M',
  role: 'Embedded Software & Firmware Engineer',
  location: 'Chennai, Tamil Nadu, India',
  phone: '+91 9962326686',
  email: 'harishmurugan1006@gmail.com',
  linkedin: 'https://linkedin.com/in/harish-m-345411313',
  github: 'https://github.com/harish1006-hub',
  resume: './Harish_M_Resume.pdf',
  status: 'AVAILABLE FOR EMBEDDED SOFTWARE & FIRMWARE ROLES — CHENNAI, IN',
  subheadline:
    'Engineering deterministic real-time firmware, multi-node CAN diagnostics, and sensor-driven safety systems across ARM7, ESP32, and AVR architectures.',
  summary:
    'Electrical and Electronics Engineering graduate specializing in embedded software development in C and Embedded C, firmware architecture, real-time sensor interfacing, and multi-node communication over CAN, UART, I2C and SPI. Focused on building deterministic, reliable embedded applications from bare-metal microcontroller peripherals to IoT safety systems.',
} as const

export const sections = [
  { id: 'architecture', label: 'ARCHITECTURE', no: '01' },
  { id: 'silicon', label: 'SILICON_STACK', no: '02' },
  { id: 'systems', label: 'SYSTEMS', no: '03' },
  { id: 'field-log', label: 'FIELD_LOG', no: '04' },
  { id: 'contact', label: 'UART_CONTACT', no: '05' },
] as const

export type Skill = { name: string; note: string; usedIn?: { label: string; href: string }[] }

const DRIVE = { label: 'DriveSense', href: 'drivesense' }
const RIDER = { label: 'Rider Safety', href: 'rider-safety' }
const QUAKE = { label: 'Earthquake Alert', href: 'earthquake' }
const INTERN = { label: 'Internship', href: 'field-log' }

export const buses: {
  id: string
  title: string
  lead: string
  skills: Skill[]
  tools?: Skill[]
}[] = [
  {
    id: 'os',
    title: 'Programming & OS',
    lead: 'The languages that end up in flash, and the OS around them.',
    skills: [
      { name: 'C', note: 'Portable logic and data structures' },
      { name: 'Embedded C', note: 'Register-level firmware', usedIn: [DRIVE, INTERN] },
      { name: 'C++', note: 'Classes over the same hardware' },
      { name: 'Basics of Linux', note: 'Shell, files and processes' },
    ],
  },
  {
    id: 'mcu',
    title: 'Microcontrollers',
    lead: 'Three architectures, each used in a project below.',
    skills: [
      { name: 'ARM7 LPC2129', note: '32-bit ARM7TDMI-S with on-chip CAN', usedIn: [DRIVE] },
      { name: 'ESP32', note: 'Dual-core MCU with Wi-Fi and Bluetooth', usedIn: [RIDER] },
      { name: 'Arduino UNO', note: '8-bit AVR ATmega328P', usedIn: [QUAKE, INTERN] },
    ],
  },
  {
    id: 'protocols',
    title: 'Communication Protocols',
    lead: 'How the boards talk to sensors, modems and each other.',
    skills: [
      { name: 'CAN', note: 'Differential pair, arbitration by message ID', usedIn: [DRIVE] },
      { name: 'UART', note: 'Asynchronous serial, TX and RX' },
      { name: 'I2C', note: 'Two wires, addressed devices' },
      { name: 'SPI', note: 'Clocked, full duplex, chip select' },
    ],
  },
  {
    id: 'concepts',
    title: 'Embedded Concepts & Tooling',
    lead: 'On-chip peripherals, and the tools used to bring them up.',
    skills: [
      { name: 'GPIO', note: 'Digital in and out' },
      { name: 'ADC', note: 'Analog sensor acquisition', usedIn: [DRIVE] },
      { name: 'Interrupts', note: 'React without polling' },
      { name: 'Timers', note: 'Periodic, predictable work' },
      { name: 'Sensor Interfacing', note: 'Signal to usable value', usedIn: [DRIVE, RIDER, QUAKE, INTERN] },
    ],
    tools: [
      { name: 'Keil', note: '' },
      { name: 'Arduino IDE', note: '' },
      { name: 'Proteus', note: '' },
      { name: 'Fritzing', note: '' },
      { name: 'Serial Monitor / PuTTY', note: '' },
    ],
  },
]

export type Project = {
  id: string
  title: string
  subtitle: string
  tags: string[]
  overview: string
  highlights: string[]
  credit?: string
}

export const projects: Record<'drivesense' | 'rider' | 'quake', Project> = {
  drivesense: {
    id: 'drivesense',
    title: 'DriveSense',
    subtitle: 'Intelligent Real-Time Vehicle Parameter Monitoring & Diagnostic System',
    tags: ['ARM7 LPC2129', 'CAN Protocol', 'Embedded C', 'ADC', 'Keil', 'Proteus'],
    overview:
      'Real-time multi-node vehicle telemetry and diagnostic system built on ARM7 LPC2129 microcontrollers communicating over a Controller Area Network (CAN) bus.',
    highlights: [
      'Implemented multiple CAN nodes with assigned Message IDs for deterministic data transmission and reception across nodes.',
      'Acquired and processed temperature, fuel level, distance and light intensity through sensor interfacing and ADC inputs, with live diagnostics on an integrated LCD.',
    ],
  },
  rider: {
    id: 'rider-safety',
    title: 'VANET-Based Rider Safety System',
    subtitle: 'Crash detection and automated emergency dispatch for two-wheelers',
    tags: ['ESP32', 'Accelerometer', 'IR Sensor', 'GPS', 'GSM', 'Real-Time Alerting'],
    overview:
      'Embedded two-wheeler rider safety and crash-detection system powered by an ESP32 microcontroller for real-time motion analysis and automated emergency dispatch.',
    highlights: [
      'Integrated an accelerometer and IR sensor to continuously monitor tilt, sudden deceleration, and abnormal rider or vehicle motion.',
      'Combined GPS coordinate acquisition with GSM cellular communication to transmit location-tagged emergency alerts automatically when an accident is detected.',
    ],
  },
  quake: {
    id: 'earthquake',
    title: 'IoT-Based Earthquake Detection and Alert System',
    subtitle: 'Seismic vibration sensing with local alarms, SMS and phone calls',
    tags: ['Arduino UNO', 'GSM SIM800C', 'Accelerometer / Vibration Sensor', 'Proteus', 'Fritzing'],
    overview:
      'Real-time seismic vibration detection and multi-channel early-warning system developed at Jerusalem College of Engineering.',
    highlights: [
      'Detects seismic vibrations using an accelerometer sensor interfaced with Arduino UNO.',
      'Activates immediate local alarms (buzzer and LED indicator) while sending automated SMS alerts and real-time phone calls through the GSM SIM800C module to warn individuals and authorities.',
    ],
    credit:
      'Department of EEE, Batch 7. Team: Harish M, Ranjith S, Vishva T. Guided by Ms. S. Sivajothi Kavitha, Assistant Professor.',
  },
}

export const bom = [
  { part: 'GSM SIM800C Module', qty: '1', price: 1200 },
  { part: 'Arduino UNO', qty: '1', price: 750 },
  { part: 'Accelerometer Sensor', qty: '1', price: 600 },
  { part: 'Power Supply', qty: '1', price: 500 },
  { part: 'Breadboard', qty: '1', price: 150 },
  { part: 'Jumper Wires', qty: 'As required', price: 100 },
  { part: 'SIM Card', qty: '1', price: 100 },
  { part: 'Buzzer', qty: '1', price: 50 },
  { part: 'LED Indicator', qty: '1', price: 10 },
]
export const bomTotal = bom.reduce((sum, row) => sum + row.price, 0)

export const fieldLog = [
  {
    kind: 'Internship',
    title: 'Embedded Systems and Robotics Intern',
    place: 'Retech Solutions Pvt. Ltd., Chennai',
    points: [
      'Engineered an LPG Gas Leakage Detection System using Arduino UNO and a gas sensor.',
      'Programmed a real-time safety alert mechanism with buzzer activation, gaining hands-on experience in Embedded C, sensor interfacing, and hardware circuit debugging.',
    ],
  },
  {
    kind: 'Education',
    title: 'B.E. in Electrical and Electronics Engineering',
    place: 'Jerusalem College of Engineering, Chennai',
    note: 'Autonomous Institution, Affiliated to Anna University',
    meta: [
      { k: 'Years', v: '2022 – 2026' },
      { k: 'CGPA', v: '8.06' },
    ],
  },
] as const

export const certifications = [
  { title: 'Advanced Course in Embedded Systems', detail: 'Course Completion Certificate', place: 'Vector Institute, Chennai' },
  { title: 'Solar Panel Installation Training', detail: 'Level 1', place: 'TNEWA Community College, Chennai' },
  { title: 'Grid Integrated Renewable Energy System', detail: 'Workshop', place: 'All India Workshop' },
]

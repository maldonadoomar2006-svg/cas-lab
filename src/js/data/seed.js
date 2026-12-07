/**
 * seed.js — Datos semilla FICTICIOS de CAS-Lab.
 * Ninguna identidad corresponde a una persona real.
 * Contraseña de demostración (solo prototipo académico): Lab2026!
 * Se almacena únicamente su hash SHA-256 con sal individual (nunca en texto plano).
 */
export const DEPARTAMENTOS = ["TI", "Computación", "Electrónica", "Contraloría"];

export const SEED = {
  version: 1,
  users: [
    {
      "id": "U-001",
      "nombre": "Ana Ruiz",
      "usuario": "ana.ruiz",
      "rol": "admin",
      "departamento": "TI",
      "estado": "activo",
      "fechaRegistro": "2026-08-03",
      "salt": "baa1ed387dcc8eb56fe2a170814575e3",
      "passwordHash": "ec5c57f03ba49c7cd7210fa7f058639847462b26c5f00c2f3c6bd3cc63e77ced"
    },
    {
      "id": "U-002",
      "nombre": "Carlos Méndez",
      "usuario": "carlos.mendez",
      "rol": "profesor",
      "departamento": "Computación",
      "estado": "activo",
      "fechaRegistro": "2026-08-05",
      "salt": "f6cdb7d30625ee6fb575880291ff0169",
      "passwordHash": "27e99b5325363c5c3408a093d3ee600b7c6cb2a0d9ce2110ef90a511df31c45d"
    },
    {
      "id": "U-003",
      "nombre": "Laura Soto",
      "usuario": "laura.soto",
      "rol": "profesor",
      "departamento": "Computación",
      "estado": "activo",
      "fechaRegistro": "2026-08-05",
      "salt": "43de7de140e1e7e573dd45a9b5851bac",
      "passwordHash": "297a46e986f57e5e8b8c9764f7cf56ed75e7ee2058004ad4668d33de84cdac3d"
    },
    {
      "id": "U-004",
      "nombre": "Jorge Paz",
      "usuario": "jorge.paz",
      "rol": "tecnico",
      "departamento": "TI",
      "estado": "activo",
      "fechaRegistro": "2026-08-10",
      "salt": "c6aa3c232be07cacbd9a7e451fde7f94",
      "passwordHash": "08b663c773e373743615d6c1f05da0c866b727ee0c8a2dc0a940ce137342435e"
    },
    {
      "id": "U-005",
      "nombre": "Elena Vega",
      "usuario": "elena.vega",
      "rol": "tecnico",
      "departamento": "TI",
      "estado": "activo",
      "fechaRegistro": "2026-08-10",
      "salt": "0f5a70fb9af11d0e509d909a79a6d477",
      "passwordHash": "4c124744fdfbbf443203c6c43dbad81f66f698efe9ae97ec4a579e803adb38c7"
    },
    {
      "id": "U-006",
      "nombre": "Diego Lara",
      "usuario": "diego.lara",
      "rol": "estudiante",
      "departamento": "Computación",
      "estado": "activo",
      "fechaRegistro": "2026-08-17",
      "salt": "aafd8f2a63dcbe8377b2ed43413456a2",
      "passwordHash": "8a7fd4dff702f1e7c077406177946720bd1f4b4e124a9da4dfd95dcf649815eb"
    },
    {
      "id": "U-007",
      "nombre": "Sofía Núñez",
      "usuario": "sofia.nunez",
      "rol": "estudiante",
      "departamento": "Electrónica",
      "estado": "activo",
      "fechaRegistro": "2026-08-17",
      "salt": "2471069070f540314686daf905c5136c",
      "passwordHash": "82432198cad51b3d7540b611413fb43b4b647bbc96ad15cca03d99ab872f6d97"
    },
    {
      "id": "U-008",
      "nombre": "Marta Gil",
      "usuario": "marta.gil",
      "rol": "auditor",
      "departamento": "Contraloría",
      "estado": "activo",
      "fechaRegistro": "2026-08-20",
      "salt": "a030c1df1420231cd7f8eddf0e2a6e56",
      "passwordHash": "5618e40607602b0061905912ee82bb415c79eb36640706cced6d6cf9f34aa30d"
    },
    {
      "id": "U-009",
      "nombre": "Raúl Campos",
      "usuario": "raul.campos",
      "rol": "estudiante",
      "departamento": "Computación",
      "estado": "deshabilitado",
      "fechaRegistro": "2026-08-17",
      "salt": "3899d9b203c11c9f91746b1842e03259",
      "passwordHash": "7566e303a9dc81cb2c9984c7f976d419d061d19ed37c3a520dc79a7a8a310ff8"
    }
  ],

  // Relaciones ReBAC: tuplas ⟨sujeto, relación, objeto⟩
  relations: [
    { sujeto: "U-002", relacion: "responsable_de", objeto: "R-GRP-REDES-A" },
    { sujeto: "U-003", relacion: "responsable_de", objeto: "R-GRP-SO-B" },
    { sujeto: "U-004", relacion: "asignado_a", objeto: "R-PC-12" },
    { sujeto: "U-005", relacion: "asignado_a", objeto: "R-PC-27" },
    { sujeto: "U-006", relacion: "inscrito_en", objeto: "R-GRP-REDES-A" },
    { sujeto: "U-009", relacion: "inscrito_en", objeto: "R-GRP-SO-B" }
  ],

  resources: [
    { id: "R-LAB-01", nombre: "Laboratorio de Cómputo 1", tipo: "laboratorio", departamento: "Computación", clasificacion: "Pública interna", vlan: 30 },
    { id: "R-PC-12", nombre: "Equipo PC-12", tipo: "equipo", departamento: "Computación", clasificacion: "Interna", vlan: 30 },
    { id: "R-PC-27", nombre: "Equipo PC-27", tipo: "equipo", departamento: "Computación", clasificacion: "Interna", vlan: 30 },
    { id: "R-SRV-ACAD", nombre: "Servidor académico (LMS)", tipo: "servidor", departamento: "Computación", clasificacion: "Interna", vlan: 50 },
    { id: "R-SRV-ADM", nombre: "Servidor de administración", tipo: "servidor", departamento: "TI", clasificacion: "Restringida", vlan: 10 },
    { id: "R-GRP-REDES-A", nombre: "Recursos del grupo Redes-A", tipo: "grupo_academico", departamento: "Computación", clasificacion: "Interna", vlan: 20 },
    { id: "R-GRP-SO-B", nombre: "Recursos del grupo SO-B", tipo: "grupo_academico", departamento: "Computación", clasificacion: "Interna", vlan: 20 },
    { id: "R-LAB-ELEC", nombre: "Laboratorio de Electrónica", tipo: "laboratorio", departamento: "Electrónica", clasificacion: "Pública interna", vlan: 30 }
  ],

  devices: [
    { id: "D-LOCK-01", nombre: "Cerradura electrónica — puerta Lab 1", tipo: "cerradura", ubicacion: "Edificio CC03 · Lab 1", estado: "habilitado", confiable: true, nivelAcceso: "Restringida", vlan: 40, departamento: "Computación", rolesPermitidos: ["admin", "profesor", "tecnico", "estudiante"] },
    { id: "D-SENS-01", nombre: "Sensor de acceso — puerta Lab 1", tipo: "sensor", ubicacion: "Edificio CC03 · Lab 1", estado: "habilitado", confiable: true, nivelAcceso: "Interna", vlan: 40, departamento: "Computación", rolesPermitidos: ["admin", "tecnico"] },
    { id: "D-MON-01", nombre: "Equipo de monitoreo (NVR)", tipo: "monitoreo", ubicacion: "Site de TI", estado: "deshabilitado", confiable: true, nivelAcceso: "Restringida", vlan: 40, departamento: "TI", rolesPermitidos: ["admin"] }
  ]
};

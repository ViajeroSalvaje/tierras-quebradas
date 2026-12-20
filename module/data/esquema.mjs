export const ESQUEMA = {
  "Actor": {
    "types": [
      "pj",
      "pnj",
      "criatura",
      "automata",
      "demonio"
    ],
    "templates": {
      "base": {
        "caracteristicas": {
          "cuerpo": {
            "valor": 5
          },
          "mente": {
            "valor": 5
          },
          "espiritu": {
            "valor": 5
          },
          "atractivo": {
            "valor": 0
          },
          "tamano": {
            "valor": 0
          }
        },
        "derivadas": {
          "fuerza": {
            "valor": 0
          },
          "mDano1m": {
            "valor": 0
          },
          "mDano2m": {
            "valor": 0
          },
          "mDano1mExtra": 0,
          "mDano2mExtra": 0,
          "fuerzaFija": null,
          "mDano1mFijo": null,
          "mDano2mFijo": null
        },
        "bases": {
          "agilidad": {
            "valor": 0
          },
          "comunicacion": {
            "valor": 0
          },
          "cultura": {
            "valor": 0
          },
          "hechiceria": {
            "valor": 0
          },
          "percepcion": {
            "valor": 0
          },
          "tecnica": {
            "valor": 0
          },
          "vigor": {
            "valor": 0
          }
        },
        "salud": {
          "pvMaxFijo": null,
          "pvMax": {
            "valor": 0
          },
          "pvActual": {
            "valor": 0
          },
          "pvRagunos": {
            "valor": 0
          },
          "pvLeve": {
            "valor": 0
          },
          "pvGrave": {
            "valor": 0
          },
          "heridasLeves1": false,
          "heridasLeves2": false,
          "heridasLeves3": false,
          "heridasLeves4": false,
          "heridasGraves1": false,
          "heridasGraves2": false,
          "debilitado": false,
          "incapacitado": false,
          "muerto": false,
          "sanando": false,
          "desangre": false,
          "dolorExtremo": false,
          "ceguera": false,
          "piernaInutilizada": false,
          "brazoInutilizado": false,
          "agonia": false
        },
        "estorbo": {
          "valor": 0
        },
        "carga": {
          "valor": 0
        },
        "dineroCobre": 0,
        "dinero": 0,
        "dineroPlata": 0,
        "dineroOro": 0,
        "descripcion": ""
      },
      "aventurero": {
        "fortuna": {
          "max": 3,
          "actual": 3,
          "lucky": 0
        },
        "destino": {
          "max": 1,
          "actual": 1,
          "puntos": []
        },
        "lealtad": {
          "caos": 0,
          "ley": 0,
          "elementos": 0,
          "antepasados": 0,
          "deidad": "",
          "divina1": 0,
          "divina2": 0,
          "divina3": 0,
          "divina4": 0
        },
        "actitudDivina": "indiferente",
        "habilidades": {
          "academia": {
            "nivel": 0,
            "px": 0,
            "base": "cultura",
            "exito": false
          },
          "actuacion": {
            "nivel": 0,
            "px": 0,
            "base": "comunicacion",
            "exito": false
          },
          "atletismo": {
            "nivel": 0,
            "px": 0,
            "base": "agilidad",
            "estorbo": 1,
            "exito": false
          },
          "buscar": {
            "nivel": 0,
            "px": 0,
            "base": "percepcion",
            "exito": false
          },
          "callejeo": {
            "nivel": 0,
            "px": 0,
            "base": "comunicacion",
            "exito": false
          },
          "conocimientoMagico": {
            "nivel": 0,
            "px": 0,
            "base": "cultura",
            "exito": false
          },
          "disfrazarse": {
            "nivel": 0,
            "px": 0,
            "base": "comunicacion",
            "exito": false
          },
          "documentacion": {
            "nivel": 0,
            "px": 0,
            "base": "percepcion",
            "exito": false
          },
          "encanto": {
            "nivel": 0,
            "px": 0,
            "base": "comunicacion",
            "exito": false
          },
          "esquivar": {
            "nivel": 0,
            "px": 0,
            "base": "agilidad",
            "estorbo": 1,
            "exito": false
          },
          "estrategia": {
            "nivel": 0,
            "px": 0,
            "base": "cultura",
            "exito": false
          },
          "forzarCerraduras": {
            "nivel": 0,
            "px": 0,
            "base": "tecnica",
            "exito": false
          },
          "hurtar": {
            "nivel": 0,
            "px": 0,
            "base": "tecnica",
            "estorbo": 1,
            "exito": false
          },
          "imponerse": {
            "nivel": 0,
            "px": 0,
            "base": "comunicacion",
            "exito": false
          },
          "instruir": {
            "nivel": 0,
            "px": 0,
            "base": "comunicacion",
            "exito": false
          },
          "artesania": {
            "nivel": 0,
            "px": 0,
            "base": "tecnica",
            "exito": false
          },
          "juego": {
            "nivel": 0,
            "px": 0,
            "base": "percepcion",
            "exito": false
          },
          "lanzar": {
            "nivel": 0,
            "px": 0,
            "base": "vigor",
            "exito": false
          },
          "leyendas": {
            "nivel": 0,
            "px": 0,
            "base": "cultura",
            "exito": false
          },
          "manejarBotes": {
            "nivel": 0,
            "px": 0,
            "base": "vigor",
            "exito": false
          },
          "manejarCarros": {
            "nivel": 0,
            "px": 0,
            "base": "tecnica",
            "exito": false
          },
          "navegacion": {
            "nivel": 0,
            "px": 0,
            "base": "cultura",
            "exito": false
          },
          "manipulacion": {
            "nivel": 0,
            "px": 0,
            "base": "comunicacion",
            "exito": false
          },
          "medicina": {
            "nivel": 0,
            "px": 0,
            "base": "cultura",
            "exito": false
          },
          "memorizar": {
            "nivel": 0,
            "px": 0,
            "base": "cultura",
            "exito": false
          },
          "montar": {
            "nivel": 0,
            "px": 0,
            "base": "vigor",
            "exito": false
          },
          "multiverso": {
            "nivel": 0,
            "px": 0,
            "base": "cultura",
            "exito": false
          },
          "oratoria": {
            "nivel": 0,
            "px": 0,
            "base": "comunicacion",
            "exito": false
          },
          "nadar": {
            "nivel": 0,
            "px": 0,
            "base": "agilidad",
            "estorbo": 2,
            "exito": false
          },
          "naturaleza": {
            "nivel": 0,
            "px": 0,
            "base": "cultura",
            "exito": false
          },
          "ocultar": {
            "nivel": 0,
            "px": 0,
            "base": "tecnica",
            "exito": false
          },
          "percatarse": {
            "nivel": 0,
            "px": 0,
            "base": "percepcion",
            "exito": false
          },
          "perspicacia": {
            "nivel": 0,
            "px": 0,
            "base": "percepcion",
            "exito": false
          },
          "pociones": {
            "nivel": 0,
            "px": 0,
            "base": "cultura",
            "exito": false
          },
          "primerosAuxilios": {
            "nivel": 0,
            "px": 0,
            "base": "tecnica",
            "exito": false
          },
          "rastrear": {
            "nivel": 0,
            "px": 0,
            "base": "percepcion",
            "exito": false
          },
          "sigilo": {
            "nivel": 0,
            "px": 0,
            "base": "agilidad",
            "estorbo": 1,
            "exito": false
          },
          "seguir": {
            "nivel": 0,
            "px": 0,
            "base": "percepcion",
            "exito": false
          },
          "suenhos": {
            "nivel": 0,
            "px": 0,
            "base": "cultura",
            "exito": false
          },
          "trepar": {
            "nivel": 0,
            "px": 0,
            "base": "agilidad",
            "estorbo": 1,
            "exito": false
          },
          "tratarAnimales": {
            "nivel": 0,
            "px": 0,
            "base": "comunicacion",
            "exito": false
          },
          "armasAsta": {
            "nivel": 0,
            "px": 0,
            "base": "vigor",
            "estorbo": 1,
            "exito": false
          },
          "escudo": {
            "nivel": 0,
            "px": 0,
            "base": "vigor",
            "estorbo": 1,
            "exito": false
          },
          "armasEspada": {
            "nivel": 0,
            "px": 0,
            "base": "vigor",
            "estorbo": 1,
            "exito": false
          },
          "armasMangos": {
            "nivel": 0,
            "px": 0,
            "base": "vigor",
            "estorbo": 1,
            "exito": false
          },
          "armasPunhal": {
            "nivel": 0,
            "px": 0,
            "base": "vigor",
            "estorbo": 1,
            "exito": false
          },
          "pelea": {
            "nivel": 0,
            "px": 0,
            "base": "vigor",
            "estorbo": 1,
            "exito": false
          },
          "arco": {
            "nivel": 0,
            "px": 0,
            "base": "tecnica",
            "estorbo": 1,
            "exito": false
          },
          "ballesta": {
            "nivel": 0,
            "px": 0,
            "base": "tecnica",
            "estorbo": 1,
            "exito": false
          },
          "canonDeMano": {
            "nivel": 0,
            "px": 0,
            "base": "tecnica",
            "estorbo": 1,
            "exito": false
          },
          "honda": {
            "nivel": 0,
            "px": 0,
            "base": "tecnica",
            "estorbo": 1,
            "exito": false
          },
          "idioma1": {
            "nivel": 0,
            "px": 0,
            "base": "cultura",
            "nombre": "",
            "exito": false
          },
          "idioma2": {
            "nivel": 0,
            "px": 0,
            "base": "cultura",
            "nombre": "",
            "exito": false
          },
          "idioma3": {
            "nivel": 0,
            "px": 0,
            "base": "cultura",
            "nombre": "",
            "exito": false
          },
          "tierrasQuebradas": {
            "nivel": 0,
            "px": 0,
            "base": "cultura",
            "exito": false
          }
        },
        "hechiceria": {
          "pmMax": 0,
          "pmActual": 0,
          "espirituConsagrado": 0,
          "verbos": {
            "aumentar": 0,
            "conocer": 0,
            "disminuir": 0,
            "dirigir": 0,
            "inhibir": 0,
            "invocar": 0,
            "modificar": 0,
            "transformar": 0
          },
          "esferas": {
            "agua": 0,
            "aire": 0,
            "fuego": 0,
            "tierra": 0,
            "cuerpo": 0,
            "espiritu": 0,
            "mente": 0,
            "planta": 0,
            "caos": 0,
            "ley": 0
          }
        },
        "heridas": [],
        "motivacion": "",
        "motivacionUsada": false,
        "tuMentira": "",
        "tuMentiraMarcas": 0,
        "pasionAmor": "",
        "pasionOdio": "",
        "pasionExtra": "",
        "pasionAmorUsada": false,
        "pasionOdioUsada": false,
        "pasionExtraUsada": false,
        "pasionFlag": "",
        "rasgosPositivos": "",
        "rasgosNegativos": "",
        "rasgoPos1": "",
        "rasgoPos2": "",
        "rasgoPos3": "",
        "rasgoPos1Usada": false,
        "rasgoPos2Usada": false,
        "rasgoPos3Usada": false,
        "rasgoNeg1": "",
        "rasgoNeg2": "",
        "rasgoNeg3": "",
        "rasgoNeg1Usada": false,
        "rasgoNeg2Usada": false,
        "rasgoNeg3Usada": false,
        "rasgos": "",
        "trasfondo": "",
        "entorno": "",
        "profesion": "",
        "edad": 30,
        "origen": "",
        "religion": "",
        "descripcionFisica": "",
        "puntosPP": 0,
        "puntosHab": 0,
        "idiomaNoativo": "",
        "donesPara": [],
        "afinidadesCon": [],
        "blancosDe": [],
        "alianzas": []
      }
    },
    "pj": {
      "templates": [
        "base",
        "aventurero"
      ]
    },
    "pnj": {
      "templates": [
        "base"
      ],
      "habilidades": {},
      "pm": 0,
      "espirituConsagrado": 0,
      "filiacion": "",
      "deidad": "",
      "deidad2": "",
      "heridas": [],
      "notas": ""
    },
    "criatura": {
      "templates": [
        "base"
      ],
      "habilidades": {},
      "poderes": "",
      "habilidadesEspeciales": "",
      "personalidad": "",
      "tipo": "",
      "proteccion": {
        "valor": 0,
        "tipo": "blanda"
      },
      "alImpacto": 0,
      "movimiento": "",
      "pm": 0,
      "espirituConsagrado": 0,
      "heridas": [],
      "notas": ""
    },
    "automata": {
      "templates": [
        "base"
      ],
      "habilidades": {},
      "pm": 0,
      "espirituConsagrado": 0,
      "valorMagico": 0,
      "proteccion": {
        "valor": 0,
        "tipo": "dura"
      },
      "alImpacto": 0,
      "coste": 0,
      "creador": "",
      "movimiento": "",
      "poderes": "",
      "deidad": "",
      "heridas": [],
      "notas": ""
    },
    "demonio": {
      "templates": [
        "base"
      ],
      "habilidades": {},
      "poderes": "",
      "debilidades": "",
      "tipo": "",
      "proteccion": {
        "valor": 0,
        "tipo": "blanda"
      },
      "alImpacto": 0,
      "movimiento": "",
      "pm": 0,
      "espirituConsagrado": 0,
      "valorMagico": 0,
      "deidad": "",
      "vinculo": "",
      "descripcion": "",
      "heridas": [],
      "notas": ""
    }
  },
  "Item": {
    "types": [
      "arma",
      "armadura",
      "hechizo",
      "ventaja",
      "rasgo",
      "pacto",
      "bendicion",
      "especie",
      "entorno",
      "origen",
      "profesion",
      "idioma",
      "objeto",
      "consumible",
      "habilidad",
      "objetoMagico",
      "deidad",
      "artefacto",
      "caracteristicaBestiario",
      "objetoDemoniaco"
    ],
    "templates": {
      "base": {
        "descripcion": "",
        "precio": 0,
        "peso": 0
      }
    },
    "arma": {
      "templates": [
        "base"
      ],
      "danoArma": "1d6",
      "bonoDano": 0,
      "manos": "1m",
      "fue": 0,
      "tipo": "cortante",
      "longitud": "media",
      "carga": 1,
      "recarga": 0,
      "habilidad": "",
      "alcance": "contacto",
      "noLetal": false,
      "tieneProteccion": false,
      "proteccionValor": 0,
      "propiedades": "",
      "precio": 0,
      "equipped": true,
      "esDemoniaco": false,
      "demonioNombre": "",
      "demonioActorId": "",
      "vm": 0,
      "bonoDanho": 0,
      "bonoHabilidad": 0,
      "bonoHabilidadClave": "",
      "bonoHabilidadClaveSistema": "",
      "danhoMagico": false,
      "danhoEspiritual": false,
      "vampiro": false,
      "irrompible": false,
      "demonioProteccion": 0,
      "salvaguardaFuego": false,
      "salvaguardaArmas": false,
      "conjuros": [],
      "pmPropios": false,
      "creadoPor": "",
      "vinculacionDios": ""
    },
    "armadura": {
      "templates": [
        "base"
      ],
      "proteccion": 0,
      "tipo": "blanda",
      "carga": 0,
      "zona": "cuerpo",
      "precio": 0,
      "esYelmo": false,
      "viseraBajada": false,
      "equipped": true,
      "esDemoniaco": false,
      "demonioNombre": "",
      "demonioActorId": "",
      "vm": 0,
      "bonoDanho": 0,
      "bonoHabilidad": 0,
      "bonoHabilidadClave": "",
      "bonoHabilidadClaveSistema": "",
      "danhoMagico": false,
      "danhoEspiritual": false,
      "vampiro": false,
      "irrompible": false,
      "demonioProteccion": 0,
      "salvaguardaFuego": false,
      "salvaguardaArmas": false,
      "conjuros": [],
      "pmPropios": false,
      "creadoPor": "",
      "vinculacionDios": ""
    },
    "hechizo": {
      "templates": [
        "base"
      ],
      "verbo": "",
      "esfera": "",
      "pmCoste": 1,
      "pmMax": 0,
      "dificultad": 15,
      "fromDemoniaco": "",
      "duracion": "",
      "alcance": "toque",
      "inmediato": false,
      "noPermanente": false,
      "requiereTiradaEspiritu": false,
      "escola": "",
      "sintaxis": "",
      "nivelLanzamiento": 0,
      "permanent": false,
      "espirituConsagrado": 0
    },
    "ventaja": {
      "templates": [
        "base"
      ],
      "coste": 0,
      "tipo": "ventaja",
      "efecto": "",
      "fuente": ""
    },
    "pacto": {
      "dios": "",
      "religion": "caos",
      "espirituConsagrado": 1,
      "notas": ""
    },
    "bendicion": {
      "coste": 1,
      "tipo": "pasiva",
      "pmCoste": 0,
      "efecto": ""
    },
    "entorno": {
      "descripcion": "",
      "habilidades": []
    },
    "origen": {
      "descripcion": "",
      "idiomaNoativo": "",
      "religion": "",
      "ppBonus": 0,
      "habilidades": []
    },
    "profesion": {
      "descripcion": "",
      "costePP": 0,
      "habilidades": [],
      "ventajas": [],
      "rasgos": [],
      "especializaciones": []
    },
    "rasgo": {
      "coste": 0,
      "tipo": "rasgoSobrenatural",
      "efecto": "",
      "habilidades": [],
      "fuente": ""
    },
    "especie": {
      "costePP": 0,
      "bonusPuntos": 0,
      "bonusCuerpo": 0,
      "bonusMente": 0,
      "bonusEspiritu": 0,
      "tamanoMin": -3,
      "tamanoMax": 3,
      "atractivoMin": -3,
      "atractivoMax": 3,
      "esteril": false,
      "extraviado": false,
      "accesoMagico": false,
      "descripcion": "",
      "rasgos": ""
    },
    "idioma": {
      "templates": [
        "base"
      ],
      "escrita": false
    },
    "objeto": {
      "templates": [
        "base"
      ],
      "carga": 0,
      "precio": 0,
      "categoria": "",
      "descripcion": "",
      "equipped": true,
      "esDemoniaco": false,
      "demonioNombre": "",
      "demonioActorId": "",
      "vm": 0,
      "bonoDanho": 0,
      "bonoHabilidad": 0,
      "bonoHabilidadClave": "",
      "bonoHabilidadClaveSistema": "",
      "danhoMagico": false,
      "danhoEspiritual": false,
      "vampiro": false,
      "irrompible": false,
      "demonioProteccion": 0,
      "salvaguardaFuego": false,
      "salvaguardaArmas": false,
      "conjuros": [],
      "pmPropios": false
    },
    "objetoMagico": {
      "tipoObjeto": "otro",
      "categoria": "encantado",
      "espiritu": 0,
      "pmActual": 0,
      "pmMax": 0,
      "requisito": "",
      "sintonizacion": 0,
      "sintonizado": false,
      "vm": 0,
      "poderesDemoniacos": {
        "bonoDanho": 0,
        "bonoHabilidad": 0,
        "bonoHabilidadClave": "",
        "danhoMagico": false,
        "danhoEspiritual": false,
        "vampiro": false,
        "irrompible": false
      },
      "danoArma": "1d6",
      "bonoDano": 0,
      "manos": "1m",
      "fue": 0,
      "tipoArma": "cortante",
      "longitud": "media",
      "alcance": "contacto",
      "habilidad": "",
      "noLetal": false,
      "tieneProteccion": false,
      "proteccionValor": 0,
      "zona": "cuerpo",
      "esYelmo": false,
      "viseraBajada": false,
      "precio": 0,
      "carga": 0,
      "recarga": 0,
      "modHabilidadClave": "",
      "modHabilidad": 0,
      "modEsferaClave": "",
      "modEsfera": 0,
      "modVerboClave": "",
      "modVerbo": 0,
      "modCombate": 0,
      "modDanho": 0,
      "modProteccion": 0,
      "proteccion": 0,
      "tipoProteccion": "blanda",
      "efecto": "",
      "descripcion": "",
      "equipped": true
    },
    "deidad": {
      "tipo": "ley",
      "principal": false,
      "epiteto": "",
      "descripcion": ""
    },
    "consumible": {
      "templates": [
        "base"
      ],
      "potencia": 0,
      "dificultad": 15,
      "dosis": 1,
      "carga": 0,
      "efecto": "",
      "descripcion": "",
      "equipped": true
    },
    "habilidad": {
      "clave": "",
      "base": "cultura",
      "estorbo": 0,
      "especializada": false,
      "descripcion": ""
    },
    "artefacto": {
      "templates": [
        "base"
      ],
      "teaurgo": "",
      "tipoObjeto": "",
      "habilidades": {},
      "pm": 0,
      "espirituConsagrado": 0,
      "valorMagico": 0,
      "vmGastado": 0,
      "proteccion": {
        "valor": 0,
        "tipo": "dura"
      },
      "alImpacto": 0,
      "movimiento": "",
      "poderes": [],
      "habilidadesSostenidas": [],
      "sosten": "",
      "deidad": "",
      "heridas": [],
      "espiritu": 0,
      "coste": 0,
      "tiempoConstruccion": "",
      "objetoBase": null,
      "equipped": true,
      "notas": ""
    },
    "caracteristicaBestiario": {
      "tipo": "rasgo",
      "vm": 0,
      "vmVariable": false,
      "dano": "",
      "creaArma": false,
      "tipoArma": "",
      "descripcion": ""
    },
    "objetoDemoniaco": {
      "demonioNombre": "",
      "demonioActorId": "",
      "tipoObjeto": "arma",
      "vm": 1,
      "bonoDanho": 0,
      "bonoHabilidad": 0,
      "bonoHabilidadClave": "",
      "bonoHabilidadClaveSistema": "",
      "danhoMagico": false,
      "danhoEspiritual": false,
      "vampiro": false,
      "irrompible": false,
      "proteccion": 0,
      "salvaguardaFuego": false,
      "salvaguardaArmas": false,
      "conjuros": [],
      "pmPropios": false,
      "pm": 0,
      "notas": "",
      "equipped": true
    }
  }
};

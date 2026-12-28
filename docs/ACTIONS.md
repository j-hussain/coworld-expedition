# Pilot message schema

Validate one outgoing JSON object with Draft 2020-12. Use integer notation for identifiers and ticks. Check the current observation for legality, including cooldowns, offers and transfers. The frame limit is 2,048 UTF-8 bytes.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Expedition v1 \u00b7 pilot to server",
  "$defs": {
    "echo": {
      "type": "object",
      "properties": {
        "echo": {
          "enum": [
            1,
            2,
            3
          ]
        }
      },
      "required": [
        "echo"
      ],
      "additionalProperties": false
    },
    "selection": {
      "type": "object",
      "properties": {
        "class": {
          "type": "integer",
          "minimum": 0,
          "maximum": 5
        },
        "ready": {
          "type": "boolean"
        },
        "boss": {
          "anyOf": [
            {
              "type": "integer",
              "minimum": 0,
              "maximum": 5
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "required": [
        "class"
      ],
      "additionalProperties": false
    },
    "action": {
      "type": "object",
      "properties": {
        "move": {
          "type": "array",
          "items": {
            "type": "number",
            "minimum": -1.001,
            "maximum": 1.001
          },
          "minItems": 2,
          "maxItems": 2
        },
        "sprint": {
          "type": "boolean"
        },
        "op": {
          "enum": [
            "idle",
            "primary",
            "secondary",
            "skill",
            "ultimate",
            "dodge",
            "jump",
            "repair",
            "revive",
            "use",
            "supply",
            "recall"
          ]
        },
        "target": {
          "anyOf": [
            {
              "type": "integer",
              "minimum": 0,
              "maximum": 65535
            },
            {
              "type": "null"
            }
          ]
        },
        "ally": {
          "anyOf": [
            {
              "type": "integer",
              "minimum": 0,
              "maximum": 2
            },
            {
              "type": "null"
            }
          ]
        },
        "aim": {
          "anyOf": [
            {
              "type": "array",
              "items": {
                "type": "number",
                "minimum": -540,
                "maximum": 540
              },
              "minItems": 2,
              "maxItems": 2
            },
            {
              "type": "null"
            }
          ]
        },
        "choose": {
          "anyOf": [
            {
              "type": "integer",
              "minimum": 0,
              "maximum": 2
            },
            {
              "type": "null"
            }
          ]
        },
        "socket": {
          "anyOf": [
            {
              "type": "integer",
              "minimum": 0,
              "maximum": 2
            },
            {
              "type": "null"
            }
          ]
        },
        "give": {
          "anyOf": [
            {
              "type": "integer",
              "minimum": 0,
              "maximum": 2
            },
            {
              "type": "null"
            }
          ]
        },
        "ping": {
          "anyOf": [
            {
              "type": "object",
              "properties": {
                "kind": {
                  "enum": [
                    "route",
                    "regroup",
                    "help",
                    "burst",
                    "supply",
                    "danger"
                  ]
                },
                "pos": {
                  "type": "array",
                  "items": {
                    "type": "number",
                    "minimum": -500,
                    "maximum": 500
                  },
                  "minItems": 2,
                  "maxItems": 2
                }
              },
              "required": [
                "kind",
                "pos"
              ],
              "additionalProperties": false
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "required": [],
      "additionalProperties": false,
      "allOf": [
        {
          "if": {
            "required": [
              "op"
            ],
            "properties": {
              "op": {
                "enum": [
                  "supply",
                  "recall"
                ]
              }
            }
          },
          "then": {
            "properties": {
              "ally": {
                "type": "integer",
                "minimum": 0,
                "maximum": 2
              },
              "give": {
                "type": "null"
              }
            },
            "required": [
              "ally"
            ]
          }
        },
        {
          "if": {
            "required": [
              "op"
            ],
            "properties": {
              "op": {
                "enum": [
                  "revive"
                ]
              }
            }
          },
          "then": {
            "properties": {
              "ally": {
                "type": "integer",
                "minimum": 0,
                "maximum": 2
              }
            },
            "required": [
              "ally"
            ]
          }
        },
        {
          "if": {
            "required": [
              "aim"
            ],
            "properties": {
              "aim": {
                "not": {
                  "type": "null"
                }
              }
            }
          },
          "then": {
            "properties": {
              "target": {
                "type": "null"
              },
              "op": {
                "enum": [
                  "primary",
                  "secondary",
                  "skill",
                  "ultimate"
                ]
              }
            },
            "required": [
              "op"
            ]
          }
        },
        {
          "if": {
            "required": [
              "socket"
            ],
            "properties": {
              "socket": {
                "not": {
                  "type": "null"
                }
              }
            }
          },
          "then": {
            "properties": {
              "choose": {
                "type": "integer",
                "minimum": 0,
                "maximum": 1
              }
            },
            "required": [
              "choose"
            ]
          }
        },
        {
          "if": {
            "required": [
              "give"
            ],
            "properties": {
              "give": {
                "not": {
                  "type": "null"
                }
              }
            }
          },
          "then": {
            "properties": {
              "ally": {
                "type": "integer",
                "minimum": 0,
                "maximum": 2
              },
              "choose": {
                "type": "null"
              }
            },
            "required": [
              "ally"
            ]
          }
        }
      ]
    },
    "decision": {
      "type": "object",
      "properties": {
        "tick": {
          "type": "integer",
          "minimum": 0
        },
        "lead": {
          "type": "integer",
          "minimum": 0,
          "maximum": 2
        },
        "action": {
          "$ref": "#/$defs/action"
        }
      },
      "required": [
        "tick",
        "action"
      ],
      "additionalProperties": false
    }
  },
  "oneOf": [
    {
      "$ref": "#/$defs/selection"
    },
    {
      "$ref": "#/$defs/decision"
    },
    {
      "$ref": "#/$defs/echo"
    }
  ]
}
```

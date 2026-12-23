// A small JSON Schema validator for the subset the tool definitions use:
// type, enum, const, pattern, length and range limits, items, properties,
// required and additionalProperties. Returns a list of readable errors; an
// empty list means the value is valid.

function typeOf(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  return typeof value;
}

function matchesType(value, expectedType) {
  const actualType = typeOf(value);
  if (expectedType === "number") return actualType === "number" || actualType === "integer";
  return actualType === expectedType;
}

export function validateAgainstSchema(value, schema, location = "arguments") {
  const errors = [];
  if (!schema || typeof schema !== "object") return errors;

  if (schema.type !== undefined) {
    const allowedTypes = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!allowedTypes.some((expectedType) => matchesType(value, expectedType))) {
      errors.push(`${location} should be ${allowedTypes.join(" or ")}, got ${typeOf(value)} ${JSON.stringify(value)}`);
      return errors;
    }
  }

  if (schema.enum && !schema.enum.some((allowed) => JSON.stringify(allowed) === JSON.stringify(value))) {
    errors.push(`${location} should be one of ${schema.enum.map((allowed) => JSON.stringify(allowed)).join(", ")}, got ${JSON.stringify(value)}`);
  }
  if (schema.const !== undefined && JSON.stringify(schema.const) !== JSON.stringify(value)) {
    errors.push(`${location} should be ${JSON.stringify(schema.const)}`);
  }

  if (typeof value === "string") {
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) {
      errors.push(`${location} ${JSON.stringify(value)} does not match the pattern ${schema.pattern}`);
    }
    if (schema.minLength !== undefined && value.length < schema.minLength) errors.push(`${location} is shorter than ${schema.minLength} characters`);
    if (schema.maxLength !== undefined && value.length > schema.maxLength) errors.push(`${location} is longer than ${schema.maxLength} characters`);
  }

  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) errors.push(`${location} ${value} is below the minimum ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) errors.push(`${location} ${value} is above the maximum ${schema.maximum}`);
    if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) errors.push(`${location} ${value} should be above ${schema.exclusiveMinimum}`);
    if (schema.exclusiveMaximum !== undefined && value >= schema.exclusiveMaximum) errors.push(`${location} ${value} should be below ${schema.exclusiveMaximum}`);
  }

  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) errors.push(`${location} should have at least ${schema.minItems} item(s)`);
    if (schema.maxItems !== undefined && value.length > schema.maxItems) errors.push(`${location} should have at most ${schema.maxItems} item(s)`);
    if (schema.items) {
      value.forEach((item, index) => errors.push(...validateAgainstSchema(item, schema.items, `${location}[${index}]`)));
    }
  }

  if (typeOf(value) === "object") {
    const properties = schema.properties || {};
    for (const requiredKey of schema.required || []) {
      if (!(requiredKey in value)) errors.push(`${location}.${requiredKey} is required but missing`);
    }
    for (const [key, propertyValue] of Object.entries(value)) {
      if (key in properties) {
        errors.push(...validateAgainstSchema(propertyValue, properties[key], `${location}.${key}`));
      } else if (schema.additionalProperties === false) {
        errors.push(`${location}.${key} is not a known argument`);
      } else if (schema.additionalProperties && typeof schema.additionalProperties === "object") {
        errors.push(...validateAgainstSchema(propertyValue, schema.additionalProperties, `${location}.${key}`));
      }
    }
  }

  return errors;
}

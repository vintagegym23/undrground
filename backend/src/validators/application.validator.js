'use strict';

const Joi = require('joi');

const quizSchema = Joi.object({
  q1: Joi.string().max(80).required(),
  q2: Joi.string().max(80).required(),
  q3: Joi.array().items(Joi.string().max(120)).min(1).required(),
  q4: Joi.number().integer().min(1).max(100).required(),
  q5: Joi.string().max(80).required(),
  q6: Joi.array().items(Joi.string().max(120)).min(1).required(),
  q7: Joi.array().items(Joi.string().max(120)).min(1).required(),
  q8: Joi.string().max(120).required(),
  q9: Joi.object({
    hasBoundaries: Joi.boolean().required(),
    selected: Joi.array().items(Joi.string().max(120)).when('hasBoundaries', {
      is: true,
      then: Joi.array().min(1).required(),
      otherwise: Joi.array().optional(),
    }),
  }).required(),
});

const formSchema = Joi.object({
  fullName: Joi.string().min(2).max(120).required(),
  age: Joi.number().integer().min(18).max(100).required(),
  gender: Joi.string().valid('Male', 'Female', 'Non-binary').required(),
  email: Joi.string().email({ tlds: { allow: false } }).max(255).required(),
  profession: Joi.string().min(2).max(120).required(),
  phone: Joi.string()
    .pattern(/^\+?[0-9]{10,15}$/)
    .message('phone must be 10-15 digits, optional + prefix')
    .required(),
  socialProfile: Joi.string().max(500).required(),
});

const applicationSchema = Joi.object({
  form: formSchema.required(),
  quiz: quizSchema.required(),
});

module.exports = { applicationSchema };

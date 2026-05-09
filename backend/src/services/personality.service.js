'use strict';

function deriveEnergyType(q4Score) {
  if (q4Score <= 34) return 'introvert';
  if (q4Score <= 65) return 'ambivert';
  return 'extrovert';
}

function deriveSocialStyle(q1, q2) {
  if (q1 === 'Talk to everyone' || q2 === 'Chaos creator') return 'connector';
  if (q1 === 'Find one person' || q2 === 'One-on-one') return 'deep-connector';
  if (q1 === 'Observe first' || q2 === 'Chill observer') return 'observer';
  if (q2 === 'Storyteller') return 'storyteller';
  if (q2 === 'Dance-floor person') return 'energizer';
  return 'social';
}

function normalizeInitiator(q5) {
  if (!q5) return 'either';
  const v = q5.toLowerCase();
  if (v.includes('i usually')) return 'self';
  if (v.includes('other')) return 'other';
  return 'either';
}

function buildPersonalityVector(quiz) {
  return {
    energyType: deriveEnergyType(quiz.q4 || 50),
    socialStyle: deriveSocialStyle(quiz.q1, quiz.q2),
    communicationTraits: Array.isArray(quiz.q3) ? quiz.q3 : [],
    conversationInitiator: normalizeInitiator(quiz.q5),
    redFlags: Array.isArray(quiz.q6) ? quiz.q6 : [],
    greenFlags: Array.isArray(quiz.q7) ? quiz.q7 : [],
    seekingOutcome: quiz.q8 || null,
    boundaries: {
      has: quiz.q9 ? Boolean(quiz.q9.hasBoundaries) : false,
      list: quiz.q9 && quiz.q9.hasBoundaries ? (quiz.q9.selected || []) : [],
    },
  };
}

module.exports = { buildPersonalityVector };

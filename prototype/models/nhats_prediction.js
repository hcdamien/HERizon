// HERizon synthetic-data prototype; not clinically validated.
// ES module. Inputs use numeric codes from the supplied variable sheet.
export function predictFrailty({age, height_in, weight_lb, phq2_total, smoking_status, self_rated_health, chair_stand_seconds, unable_to_complete = false}) {
  if (![age,height_in,weight_lb,phq2_total,smoking_status,self_rated_health].every(Number.isFinite) || age < 65 || height_in <= 0 || weight_lb <= 0 || !Number.isInteger(phq2_total) || phq2_total < 0 || phq2_total > 6 || ![0,1,2].includes(smoking_status) || ![1,2,3,4,5].includes(self_rated_health) || typeof unable_to_complete !== 'boolean') throw new Error('Invalid health profile');
  if (!unable_to_complete && (!Number.isFinite(chair_stand_seconds) || chair_stand_seconds <= 0)) throw new Error('Valid chair stand time required');
  const bmi = 703 * weight_lb / height_in ** 2;
  const t = chair_stand_seconds;
  const score = unable_to_complete || t > 60 ? 0 : t >= 16.7 ? 1 : t >= 13.7 ? 2 : t >= 11.2 ? 3 : 4;
  const lp = -5.7566247357147624 + 0.0546149950659840 * age + 0.0333436509759515 * bmi + 0.2650231941352327 * phq2_total - 0.3310060642600637 * score + [0,0.0795068955701269,0.5509739390235857][smoking_status] + [0,0.3760209388479399,0.5813506777341153,0.8816237100794336,0.9651790478092283][self_rated_health-1];
  return {bmi, chair_stand_score: score, frailty_probability: 1/(1+Math.exp(-lp))};
}

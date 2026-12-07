export type PolicyName = 'terms' | 'privacy';

const POLICY_SLUGS: Record<PolicyName, string> = {
  terms: `${process.env.POLICY_TERMS}`,
  privacy: `${process.env.POLICY_PRIVACY}`,
};

export function getPolicySlug(policyName: string) {
  return policyName === 'terms' || policyName === 'privacy' ? POLICY_SLUGS[policyName] : null;
}

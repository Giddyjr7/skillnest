import React, { useState } from 'react';
import { View, Text, ScrollView, TextInput, Pressable, StyleSheet, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { OFFICIAL_CATEGORIES } from '../../../src/constants/categories';
import { LiveMilestoneBox } from '../../../src/components/buying/LiveMilestoneBox';
import { ApiError, createJob, publishJob, SessionExpiredError } from '../../../src/services/api';
import type { CreateJobInput } from '../../../src/services/api';
import { useUser } from '../../../src/context/UserContext';

interface MilestoneRow {
  id: string;
  title: string;
  amount: string;
}

export default function PostJobScreen() {
  const router = useRouter();
  const { logout } = useUser();

  // Form state
  const [jobTitle, setJobTitle] = useState('');
  const [category, setCategory] = useState(OFFICIAL_CATEGORIES[3].label); // Graphic Design
  const [experienceLevel, setExperienceLevel] = useState<'ENTRY' | 'INTERMEDIATE' | 'EXPERT'>('INTERMEDIATE');
  const [description, setDescription] = useState('');
  const [timeline, setTimeline] = useState('1–3 months');
  const [locationPref, setLocationPref] = useState('');
  const [skills, setSkills] = useState('');
  const [remotePreference, setRemotePreference] = useState<'REMOTE' | 'ON_SITE' | 'EITHER'>('REMOTE');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [unpublishedDraftId, setUnpublishedDraftId] = useState<string | null>(null);

  // Milestones state with default values from HTML mockup
  const [milestones, setMilestones] = useState<MilestoneRow[]>([
    { id: '1', title: 'Discovery & strategy session', amount: '600' },
    { id: '2', title: 'Concept directions', amount: '1400' },
    { id: '3', title: 'Final files & handover', amount: '900' },
  ]);

  // Handle milestone edits
  const updateMilestone = (id: string, field: 'title' | 'amount', value: string) => {
    setMilestones(prev =>
      prev.map(m => (m.id === id ? { ...m, [field]: value } : m))
    );
    clearFieldError('milestones');
  };

  const addMilestone = () => {
    const nextId = (milestones.length + 1).toString();
    setMilestones(prev => [
      ...prev,
      { id: Date.now().toString(), title: `Milestone ${nextId}`, amount: '500' },
    ]);
    clearFieldError('milestones');
  };

  const removeMilestone = (id: string) => {
    if (milestones.length <= 1) return; // Keep at least one row
    setMilestones(prev => prev.filter(m => m.id !== id));
    clearFieldError('milestones');
  };

  const parseMilestoneAmount = (value: string) => {
    const amount = Number(value.replace(/[$,\s]/g, ''));
    return Number.isFinite(amount) ? amount : 0;
  };
  const normalizedMilestoneAmount = (value: string) => value.replace(/[$,\s]/g, '');

  // Calculate live totals
  const milestonesTotal = milestones.reduce((sum, m) => sum + parseMilestoneAmount(m.amount), 0);

  const clearFieldError = (field: string) => {
    setFieldErrors(previous => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const buildInput = (): CreateJobInput => ({
    title: jobTitle.trim(),
    category: category.trim(),
    description: description.trim(),
    experienceLevel,
    timeline: timeline.trim(),
    requiredSkills: [...new Set(skills.split(',').map(skill => skill.trim()).filter(Boolean))],
    locationPreference: locationPref.trim() || null,
    remotePreference,
    milestones: milestones.map(item => ({
      title: item.title.trim(),
      amount: normalizedMilestoneAmount(item.amount),
    })),
  });

  const validate = () => {
    const errors: Record<string, string> = {};
    if (!jobTitle.trim()) errors.title = 'Enter a job title.';
    if (!description.trim()) errors.description = 'Enter a job description.';
    if (!OFFICIAL_CATEGORIES.some(item => item.label === category.trim())) {
      errors.category = 'Choose a category from the official list.';
    }
    if (!timeline.trim()) errors.timeline = 'Enter a reasonable timeline.';
    const parsedMilestones = milestones.map(item => ({
      title: item.title.trim(),
      amount: parseMilestoneAmount(item.amount),
    }));
    if (
      parsedMilestones.length === 0 ||
      parsedMilestones.some(item => !item.title || item.amount <= 0)
    ) {
      errors.milestones = 'Each milestone needs a title and an amount above $0.';
    }
    if (milestones.some(item => !/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(normalizedMilestoneAmount(item.amount)))) {
      errors.milestones = 'Milestone amounts must be valid decimals with up to two decimal places.';
    }
    if (parsedMilestones.length > 50) {
      errors.milestones = 'A job can have no more than 50 milestones.';
    }
    const skillList = skills.split(',').map(skill => skill.trim()).filter(Boolean);
    if (skillList.length > 30 || skillList.some(skill => skill.length > 80)) {
      errors.skills = 'Enter no more than 30 skills.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return false;
    }
    return true;
  };

  const handlePostJob = async () => {
    if (saving || !validate()) return;
    setSaving(true);
    setRequestError(null);
    let targetDraftId = unpublishedDraftId;
    try {
      if (!targetDraftId) {
        targetDraftId = (await createJob(buildInput())).id;
        setUnpublishedDraftId(targetDraftId);
      }
      if (!targetDraftId) throw new Error('Job draft creation returned no identifier.');
      const published = await publishJob(targetDraftId);
      setUnpublishedDraftId(null);
      router.push(`/jobs/${published.id}` as any);
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setRequestError(
        error instanceof ApiError
          ? error.message
          : targetDraftId
            ? 'The saved draft could not be published. Retry to publish that same draft.'
            : 'Unable to publish this job.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDraft = async () => {
    if (saving || !validate()) return;
    setSaving(true);
    setRequestError(null);
    try {
      const draft = await createJob(buildInput());
      router.push(`/jobs/${draft.id}` as any);
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setRequestError(error instanceof ApiError ? error.message : 'Unable to save this job.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView className="flex-1 bg-bg-alt" contentContainerStyle={{ paddingBottom: 64 }}>
      <View className="px-6 py-9 max-w-[1180px] w-full self-center">
        
        {/* Page Head */}
        <View style={styles.postHead}>
          <Text style={styles.title}>Post a Job</Text>
          <Text style={styles.subtitle}>
            Write the brief, then break the budget into milestones. Freelancers bid against the plan, not a vague number.
          </Text>
        </View>

        {/* Layout Grid */}
        <View style={styles.postLayout}>
          
          {/* Form Left Side */}
          <View style={styles.formCol}>
            
            {/* Job Details Card */}
            <View style={styles.formSection}>
              <Text style={styles.sectionTitle}>Job Details</Text>

              {/* Title */}
              <View style={styles.field}>
                <Text style={styles.label}>Job Title</Text>
                <TextInput
                  style={styles.input}
                  value={jobTitle}
                  onChangeText={value => {
                    setJobTitle(value);
                    clearFieldError('title');
                  }}
                  placeholder="Rebrand for a specialty coffee roaster"
                  placeholderTextColor="#93A0B4"
                />
                <Text style={styles.hint}>
                  Be specific — "Rebrand for a specialty coffee roaster" beats "Need a logo".
                </Text>
                {!!fieldErrors.title && <Text style={styles.fieldError}>{fieldErrors.title}</Text>}
              </View>

              {/* Category & Experience Level */}
              <View style={styles.twoCol}>
                <View style={[styles.field, { flex: 1 }]}>
                  <Text style={styles.label}>Category</Text>
                  {Platform.OS === 'web' ? (
                    <select
                      value={category}
                      onChange={(e) => {
                        setCategory(e.target.value);
                        clearFieldError('category');
                      }}
                      style={styles.webSelect as any}
                    >
                      {OFFICIAL_CATEGORIES.map(c => (
                        <option key={c.label} value={c.label}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <TextInput
                      style={styles.input}
                      value={category}
                      onChangeText={value => {
                        setCategory(value);
                        clearFieldError('category');
                      }}
                    />
                  )}
                  {!!fieldErrors.category && <Text style={styles.fieldError}>{fieldErrors.category}</Text>}
                </View>

                <View style={[styles.field, { flex: 1 }]}>
                  <Text style={styles.label}>Experience Level</Text>
                  <View style={styles.preferenceRow}>
                    {([
                      ['ENTRY', 'Entry'],
                      ['INTERMEDIATE', 'Intermediate'],
                      ['EXPERT', 'Expert'],
                    ] as const).map(([value, label]) => (
                      <Pressable
                        key={value}
                        accessibilityRole="button"
                        accessibilityState={{ selected: experienceLevel === value }}
                        onPress={() => setExperienceLevel(value)}
                        style={[
                          styles.preferenceOption,
                          experienceLevel === value && styles.preferenceOptionSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.preferenceOptionText,
                            experienceLevel === value && styles.preferenceOptionTextSelected,
                          ]}
                        >
                          {label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </View>

              {/* Description */}
              <View style={styles.field}>
                <Text style={styles.label}>Description</Text>
                <TextInput
                  style={[styles.input, styles.multiline]}
                  value={description}
                  onChangeText={value => {
                    setDescription(value);
                    clearFieldError('description');
                  }}
                  multiline
                  numberOfLines={4}
                  placeholder="Context, deliverables, and what success looks like."
                  placeholderTextColor="#93A0B4"
                />
                {!!fieldErrors.description && <Text style={styles.fieldError}>{fieldErrors.description}</Text>}
              </View>

              {/* Timeline & Location */}
              <View style={styles.twoCol}>
                <View style={[styles.field, { flex: 1 }]}>
                  <Text style={styles.label}>Timeline</Text>
                  {Platform.OS === 'web' ? (
                    <select
                      value={timeline}
                      onChange={(e) => {
                        setTimeline(e.target.value);
                        clearFieldError('timeline');
                      }}
                      style={styles.webSelect as any}
                    >
                      <option value="Less than 1 month">Less than 1 month</option>
                      <option value="1–3 months">1–3 months</option>
                      <option value="3+ months">3+ months</option>
                    </select>
                  ) : (
                    <TextInput
                      style={styles.input}
                      value={timeline}
                      onChangeText={value => {
                        setTimeline(value);
                        clearFieldError('timeline');
                      }}
                    />
                  )}
                  {!!fieldErrors.timeline && <Text style={styles.fieldError}>{fieldErrors.timeline}</Text>}
                </View>

                <View style={[styles.field, { flex: 1 }]}>
                  <Text style={styles.label}>Location Preference</Text>
                  <TextInput
                    style={styles.input}
                    value={locationPref}
                    onChangeText={setLocationPref}
                    placeholder="Anywhere"
                    placeholderTextColor="#93A0B4"
                  />
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Work Location</Text>
                <View style={styles.preferenceRow}>
                  {(['Remote', 'On-site', 'Either'] as const).map(option => (
                    <Pressable
                      key={option}
                      accessibilityRole="button"
                      accessibilityState={{
                        selected:
                          remotePreference ===
                          (option === 'Remote' ? 'REMOTE' : option === 'On-site' ? 'ON_SITE' : 'EITHER'),
                      }}
                      onPress={() => setRemotePreference(
                        option === 'Remote' ? 'REMOTE' : option === 'On-site' ? 'ON_SITE' : 'EITHER'
                      )}
                      style={[
                        styles.preferenceOption,
                        remotePreference === (
                          option === 'Remote' ? 'REMOTE' : option === 'On-site' ? 'ON_SITE' : 'EITHER'
                        ) && styles.preferenceOptionSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.preferenceOptionText,
                          remotePreference === (
                            option === 'Remote' ? 'REMOTE' : option === 'On-site' ? 'ON_SITE' : 'EITHER'
                          ) && styles.preferenceOptionTextSelected,
                        ]}
                      >
                        {option}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Skills Required */}
              <View style={styles.field}>
                <Text style={styles.label}>Skills Required</Text>
                <TextInput
                  style={styles.input}
                  value={skills}
                  onChangeText={value => {
                    setSkills(value);
                    clearFieldError('skills');
                  }}
                  placeholder="Brand identity, packaging, art direction"
                  placeholderTextColor="#93A0B4"
                />
              </View>
              {!!fieldErrors.skills && <Text style={styles.fieldError}>{fieldErrors.skills}</Text>}

              <View style={styles.field}>
                <Text style={styles.label}>Reference files</Text>
                <Text style={styles.attachmentNote}>
                  File attachments are not available yet. Add reference links to the job description for now.
                </Text>
              </View>

            </View>

            {/* Milestone Builder Card */}
            <View style={styles.milestoneBuilder}>
              <Text style={styles.sectionTitle}>Milestone Builder</Text>
              <Text style={styles.builderHint}>
                Add stages and amounts — the budget totals as you type.
              </Text>

              {milestones.map((item, idx) => (
                <View key={item.id} style={styles.mInputRow}>
                  <View style={styles.mNum}>
                    <Text style={styles.mNumText}>{idx + 1}</Text>
                  </View>
                  
                  <View style={{ flex: 1 }}>
                    <TextInput
                      style={styles.mInput}
                      value={item.title}
                      onChangeText={(val) => updateMilestone(item.id, 'title', val)}
                      placeholder="Milestone title"
                      placeholderTextColor="#93A0B4"
                    />
                  </View>

                  <View style={{ width: 110 }}>
                    <TextInput
                      style={styles.mInput}
                      value={item.amount.startsWith('$') ? item.amount : `$${item.amount}`}
                      onChangeText={(val) => updateMilestone(item.id, 'amount', val.replace('$', ''))}
                      keyboardType="numeric"
                      placeholder="$0"
                      placeholderTextColor="#93A0B4"
                    />
                  </View>

                  <Pressable style={styles.mRemove} onPress={() => removeMilestone(item.id)}>
                    <Text style={styles.mRemoveText}>✕</Text>
                  </Pressable>
                </View>
              ))}

              <Pressable onPress={addMilestone} style={styles.addMilestoneBtn}>
                <Text style={styles.addMilestoneText}>+ Add milestone</Text>
              </Pressable>
              {!!fieldErrors.milestones && <Text style={styles.fieldError}>{fieldErrors.milestones}</Text>}
            </View>

          </View>

          {/* Tips & Budget Right Side */}
          <View style={styles.sideCol}>
            
            {/* Tips Card */}
            <View style={styles.tipsCard}>
              <Text style={styles.tipsTitle}>Job publishing</Text>
              
              <View style={styles.tipItem}>
                <Text style={styles.tick}>✓</Text>
                <Text style={styles.tipText}>Your job is created as a draft before it is published.</Text>
              </View>

              <View style={styles.tipItem}>
                <Text style={styles.tick}>✓</Text>
                <Text style={styles.tipText}>Freelancers can submit proposals after the job is open.</Text>
              </View>

              <View style={styles.tipItem}>
                <Text style={styles.tick}>✓</Text>
                <Text style={styles.tipText}>Set milestone amounts to match your total project budget.</Text>
              </View>
            </View>

            {/* Live Milestone Budget Box */}
            <LiveMilestoneBox
              milestoneCount={milestones.length}
              milestonesTotal={milestonesTotal}
              onPost={handlePostJob}
              onSaveDraft={handleSaveDraft}
              disabled={saving}
            />
            {!!requestError && <Text style={styles.fieldError}>{requestError}</Text>}

          </View>

        </View>

      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  postHead: {
    marginBottom: 32,
  },
  title: {
    fontSize: 26,
    fontFamily: 'Manrope_800ExtraBold',
    color: '#10172A',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: '#5B6472',
    fontFamily: 'Inter_400Regular',
  },
  postLayout: {
    flexDirection: 'row',
    gap: 36,
    flexWrap: 'wrap',
  },
  formCol: {
    flex: 1,
    minWidth: 320,
  },
  sideCol: {
    width: 320,
    minWidth: 280,
  },
  formSection: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E7E9F1',
    borderRadius: 14,
    padding: 26,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: 'Manrope_700Bold',
    color: '#10172A',
    marginBottom: 18,
  },
  field: {
    marginBottom: 20,
  },
  label: {
    fontSize: 13,
    fontFamily: 'Inter_700Bold',
    color: '#10172A',
    marginBottom: 7,
  },
  input: {
    width: '100%',
    borderWidth: 1.5,
    borderColor: '#E7E9F1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14.5,
    fontFamily: 'Inter_400Regular',
    color: '#10172A',
    backgroundColor: '#FFFFFF',
  },
  multiline: {
    minHeight: 110,
    textAlignVertical: 'top',
  },
  webSelect: {
    width: '100%',
    borderWidth: 1.5,
    borderColor: '#E7E9F1',
    borderStyle: 'solid',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 14.5,
    fontFamily: 'Inter',
    color: '#10172A',
    backgroundColor: '#FFFFFF',
    outlineStyle: 'none',
  } as any,
  hint: {
    fontSize: 12,
    color: '#93A0B4',
    fontFamily: 'Inter_400Regular',
    marginTop: 6,
  },
  fieldError: {
    color: '#B42318',
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    marginTop: 6,
  },
  preferenceRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  preferenceOption: {
    borderWidth: 1,
    borderColor: '#E7E9F1',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
  },
  preferenceOptionSelected: {
    backgroundColor: '#FDE8EF',
    borderColor: '#EC1257',
  },
  preferenceOptionText: {
    color: '#5B6472',
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  preferenceOptionTextSelected: {
    color: '#C10E48',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 16,
    flexWrap: 'wrap',
  },
  attachmentNote: {
    color: '#5B6472',
    fontSize: 13.5,
    fontFamily: 'Inter_500Medium',
    lineHeight: 19,
  },
  milestoneBuilder: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E7E9F1',
    borderRadius: 14,
    padding: 26,
  },
  builderHint: {
    fontSize: 12,
    color: '#93A0B4',
    fontFamily: 'Inter_400Regular',
    marginBottom: 18,
    marginTop: -12,
  },
  mInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  mNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F6F7FB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mNumText: {
    color: '#5B6472',
    fontSize: 12,
    fontFamily: 'Inter_700Bold',
  },
  mInput: {
    borderWidth: 1.5,
    borderColor: '#E7E9F1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    fontFamily: 'Inter_400Regular',
    color: '#10172A',
    backgroundColor: '#FFFFFF',
  },
  mRemove: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mRemoveText: {
    color: '#93A0B4',
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  addMilestoneBtn: {
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  addMilestoneText: {
    color: '#EC1257',
    fontFamily: 'Inter_700Bold',
    fontSize: 13.5,
  },
  tipsCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E7E9F1',
    borderRadius: 14,
    padding: 22,
    marginBottom: 20,
  },
  tipsTitle: {
    fontSize: 14,
    fontFamily: 'Manrope_700Bold',
    color: '#10172A',
    marginBottom: 14,
  },
  tipItem: {
    flexDirection: 'row',
    gap: 9,
    marginBottom: 12,
  },
  tick: {
    color: '#EC1257',
    fontFamily: 'Inter_800ExtraBold',
  },
  tipText: {
    fontSize: 13,
    color: '#5B6472',
    fontFamily: 'Inter_400Regular',
    flex: 1,
    lineHeight: 18,
  },
});

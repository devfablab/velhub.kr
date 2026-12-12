'use client';

import { type JSX, useState } from 'react';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import InfoOutlineRoundedIcon from '@mui/icons-material/InfoOutlineRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import {
  Box,
  Button,
  FormControlLabel,
  InputAdornment,
  Radio,
  RadioGroup,
  Stack,
  styled,
  TextField,
  Typography,
} from '@mui/material';
import { runInputAdornmentAction } from '@/lib/runInputAdornmentAction';
import { getDisplayNameErrorMessage, limitDisplayNameInput, normalizeDisplayName } from '@/lib/users/displayName';
import IdentityVerificationButton from '@/components/buttons/IdentityVerificationButton';
import FormErrorDialog from '@/components/FormErrorDialog';
import { LoadingIndicator } from '@/components/LoadingIndicator';

type FormSubmitEvent = Parameters<NonNullable<JSX.IntrinsicElements['form']['onSubmit']>>[0];
type InputChangeEvent = Parameters<NonNullable<JSX.IntrinsicElements['input']['onChange']>>[0];
type TextFieldChangeEvent = React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>;

type JoinQuestionRow = {
  id: string;
  type: 'subjective' | 'objective';
  question: string;
  allow_image: boolean;
  options: string[];
};

export type JoinResponse = {
  ok?: boolean;
  siteName?: string;
  join?: {
    join_notice: string;
    join_question_status: string;
    join_questions: JoinQuestionRow[];
    join_accept_status: string;
    join_accept_start_day: string | null;
    join_accept_end_day: string | null;
    join_type: string;
    policy_post: string;
    policy_comment: string;
    rejected_at?: string | null;
  };
  error?: string;
  isIdentityVerified?: boolean;
};

type NicknameCheckResponse = {
  ok?: boolean;
  isAvailable?: boolean;
  error?: string;
};

type AnswerRow = {
  question_id: string;
  answer_text: string;
  selected_option: string;
  answer_image: string;
  answer_image_url: string;
};

type Props = {
  siteName: string;
  initialData: JoinResponse | null;
  initialError: string;
};

const VisuallyHiddenInput = styled('input')({
  clip: 'rect(0 0 0 0)',
  clipPath: 'inset(50%)',
  height: 1,
  overflow: 'hidden',
  position: 'absolute',
  bottom: 0,
  left: 0,
  whiteSpace: 'nowrap',
  width: 1,
});

export default function Opt({ siteName, initialData, initialError }: Props) {
  const initialJoin = initialData?.join;
  const initialQuestions =
    initialJoin?.join_question_status === 'enabled' && Array.isArray(initialJoin.join_questions)
      ? initialJoin.join_questions
      : [];

  const [joinType] = useState(initialJoin?.join_type ?? '');
  const [nickname, setNickname] = useState('');
  const [joinNotice] = useState(initialJoin?.join_notice ?? '');
  const [joinQuestionStatus] = useState(initialJoin?.join_question_status ?? '');
  const [joinQuestions] = useState<JoinQuestionRow[]>(initialQuestions);
  const [answers, setAnswers] = useState<Record<string, AnswerRow>>(() =>
    initialQuestions.reduce<Record<string, AnswerRow>>((accumulator, question) => {
      accumulator[question.id] = {
        question_id: question.id,
        answer_text: '',
        selected_option: '',
        answer_image: '',
        answer_image_url: '',
      };
      return accumulator;
    }, {}),
  );
  const [isRejectedHistory] = useState(Boolean(initialJoin?.rejected_at));
  const [nicknameErrorMessage, setNicknameErrorMessage] = useState('');
  const [nicknameSuccessMessage, setNicknameSuccessMessage] = useState('');
  const [isNicknameChecked, setIsNicknameChecked] = useState(false);
  const [checkedNickname, setCheckedNickname] = useState('');
  const [isCheckingNickname, setIsCheckingNickname] = useState(false);
  const [errorMessage, setErrorMessage] = useState(initialError || initialData?.error || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadingQuestionId, setUploadingQuestionId] = useState('');

  function handleNicknameChange(event: InputChangeEvent) {
    const nextValue = limitDisplayNameInput(event.currentTarget.value);

    setNickname(nextValue);
    setIsNicknameChecked(false);
    setCheckedNickname('');
    setNicknameErrorMessage('');
    setNicknameSuccessMessage('');
    setErrorMessage('');
  }

  async function handleCheckNickname() {
    const trimmedNickname = normalizeDisplayName(nickname);

    if (!trimmedNickname) {
      setNicknameErrorMessage('닉네임을 입력해주세요.');
      setNicknameSuccessMessage('');
      setIsNicknameChecked(false);
      setCheckedNickname('');
      return;
    }

    const nicknameValidationMessage = getDisplayNameErrorMessage(trimmedNickname, '별명');

    if (nicknameValidationMessage) {
      setNicknameErrorMessage(nicknameValidationMessage);
      setNicknameSuccessMessage('');
      setIsNicknameChecked(false);
      setCheckedNickname('');
      return;
    }

    try {
      setIsCheckingNickname(true);
      setNicknameErrorMessage('');
      setNicknameSuccessMessage('');

      const response = await fetch(
        `/api/manage/join/approved/check-nickname?siteName=${siteName}&nickname=${encodeURIComponent(trimmedNickname)}`,
        {
          method: 'GET',
          credentials: 'include',
        },
      );

      const result = (await response.json()) as NicknameCheckResponse;

      if (!response.ok) {
        throw new Error(result.error ?? '닉네임을 확인하지 못했습니다.');
      }

      if (result.isAvailable === false) {
        setNicknameErrorMessage('이미 사용 중인 닉네임입니다.');
        setNicknameSuccessMessage('');
        setIsNicknameChecked(false);
        setCheckedNickname('');
        return;
      }

      setNicknameSuccessMessage('사용 가능한 닉네임입니다.');
      setNicknameErrorMessage('');
      setIsNicknameChecked(true);
      setCheckedNickname(trimmedNickname);
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setNicknameErrorMessage(unknownError.message || '닉네임을 확인하지 못했습니다.');
      } else {
        setNicknameErrorMessage('닉네임을 확인하지 못했습니다.');
      }
      setNicknameSuccessMessage('');
      setIsNicknameChecked(false);
      setCheckedNickname('');
    } finally {
      setIsCheckingNickname(false);
    }
  }

  function handleAnswerTextChange(questionId: string, event: TextFieldChangeEvent) {
    const nextValue = event.currentTarget.value;

    setAnswers((previousAnswers) => ({
      ...previousAnswers,
      [questionId]: {
        ...previousAnswers[questionId],
        answer_text: nextValue,
      },
    }));
    setErrorMessage('');
  }

  function handleAnswerOptionChange(questionId: string, event: InputChangeEvent) {
    const nextValue = event.currentTarget.value;

    setAnswers((previousAnswers) => ({
      ...previousAnswers,
      [questionId]: {
        ...previousAnswers[questionId],
        selected_option: nextValue,
      },
    }));
    setErrorMessage('');
  }

  async function handleAnswerImageChange(questionId: string, event: InputChangeEvent) {
    const inputElement = event.currentTarget;
    const selectedFile = inputElement.files?.[0];

    if (!selectedFile || uploadingQuestionId) {
      inputElement.value = '';
      return;
    }

    if (selectedFile.size > 1024 * 1024) {
      setErrorMessage('답변 이미지는 1MB 이하만 업로드할 수 있습니다.');
      inputElement.value = '';
      return;
    }

    try {
      setErrorMessage('');
      setUploadingQuestionId(questionId);

      const previousAnswerImage = answers[questionId]?.answer_image ?? '';

      const formData = new FormData();
      formData.append('file', selectedFile);

      const response = await fetch('/api/attachment/add/community-answer', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error ?? '이미지 업로드에 실패했습니다.');
      }

      if (!result.answerImage || !result.url) {
        throw new Error('이미지 업로드에 실패했습니다.');
      }

      if (previousAnswerImage) {
        const deleteResponse = await fetch('/api/attachment/delete/community-answer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ path: previousAnswerImage }),
        });

        if (!deleteResponse.ok) {
          throw new Error('기존 이미지 삭제에 실패했습니다.');
        }
      }

      setAnswers((previousAnswers) => ({
        ...previousAnswers,
        [questionId]: {
          ...previousAnswers[questionId],
          answer_image: result.answerImage,
          answer_image_url: result.url,
        },
      }));
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '이미지 업로드에 실패했습니다.');
      } else {
        setErrorMessage('이미지 업로드에 실패했습니다.');
      }
    } finally {
      setUploadingQuestionId('');
      inputElement.value = '';
    }
  }

  async function handleDeleteAnswerImage(questionId: string) {
    const targetImagePath = answers[questionId]?.answer_image ?? '';

    if (!targetImagePath || uploadingQuestionId) {
      return;
    }

    try {
      setErrorMessage('');
      setUploadingQuestionId(questionId);

      const response = await fetch('/api/attachment/delete/community-answer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          path: targetImagePath,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error ?? '이미지 삭제에 실패했습니다.');
      }

      setAnswers((previousAnswers) => ({
        ...previousAnswers,
        [questionId]: {
          ...previousAnswers[questionId],
          answer_image: '',
          answer_image_url: '',
        },
      }));
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '이미지 삭제에 실패했습니다.');
      } else {
        setErrorMessage('이미지 삭제에 실패했습니다.');
      }
    } finally {
      setUploadingQuestionId('');
    }
  }

  async function handleSubmit(event: FormSubmitEvent) {
    event.preventDefault();

    if (isSubmitting || uploadingQuestionId || isCheckingNickname) {
      return;
    }

    const trimmedNickname = normalizeDisplayName(nickname);

    if (trimmedNickname) {
      if (!isNicknameChecked || checkedNickname !== trimmedNickname) {
        setErrorMessage('닉네임 중복 확인을 해주세요.');
        return;
      }

      if (nicknameErrorMessage) {
        setErrorMessage('닉네임을 확인해주세요.');
        return;
      }
    }

    const normalizedAnsweredQuestions = joinQuestions.map((question) => {
      const answer = answers[question.id] ?? {
        question_id: question.id,
        answer_text: '',
        selected_option: '',
        answer_image: '',
        answer_image_url: '',
      };

      return {
        question_id: question.id,
        type: question.type,
        question: question.question,
        answer_text: question.type === 'subjective' && !question.allow_image ? answer.answer_text.trim() : null,
        selected_option: question.type === 'objective' ? answer.selected_option.trim() : null,
        answer_image: question.type === 'subjective' && question.allow_image ? answer.answer_image.trim() : null,
      };
    });

    const hasEmptySubjectiveText = normalizedAnsweredQuestions.some(
      (answer) => answer.type === 'subjective' && answer.answer_image === null && !answer.answer_text,
    );

    if (hasEmptySubjectiveText) {
      setErrorMessage('주관식 답변을 입력해주세요.');
      return;
    }

    const hasEmptyObjective = normalizedAnsweredQuestions.some(
      (answer) => answer.type === 'objective' && !answer.selected_option,
    );

    if (hasEmptyObjective) {
      setErrorMessage('객관식 답변을 선택해주세요.');
      return;
    }

    const hasEmptySubjectiveImage = normalizedAnsweredQuestions.some(
      (answer) => answer.type === 'subjective' && answer.answer_text === null && !answer.answer_image,
    );

    if (hasEmptySubjectiveImage) {
      setErrorMessage('이미지 답변을 업로드해주세요.');
      return;
    }

    try {
      setErrorMessage('');
      setIsSubmitting(true);

      const response = await fetch('/api/manage/members/join', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          siteName,
          nickname,
          answeredQuestions: normalizedAnsweredQuestions,
        }),
      });

      const result = (await response.json()) as JoinResponse;

      if (!response.ok) {
        throw new Error(result.error ?? '가입에 실패했습니다.');
      }

      window.location.replace(`/${siteName}`);
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '가입에 실패했습니다.');
      } else {
        setErrorMessage('가입에 실패했습니다.');
      }
      setIsSubmitting(false);
    }
  }

  if (joinType === 'invite') {
    return (
      <>
        <p className="alert warning">
          <WarningAmberRoundedIcon />
          <span>초대 전용 커뮤니티입니다.</span>
        </p>
        <p className="alert info">
          <InfoOutlineRoundedIcon />
          <span>초대장을 받으셨다면 초대장 링크를 이용하세요.</span>
        </p>
      </>
    );
  }

  if (initialData?.ok && initialData.isIdentityVerified === false) {
    return (
      <Stack gap={2.5}>
        <p className="alert info">
          <InfoOutlineRoundedIcon />
          <span>커뮤니티에 가입하려면 본인인증이 필요합니다.</span>
        </p>
        <Stack direction="row" justifyContent="flex-end">
          <IdentityVerificationButton className="button medium submit" />
        </Stack>
      </Stack>
    );
  }

  return (
    <Stack component="form" gap={2.5} onSubmit={handleSubmit}>
      {joinNotice ? (
        <p className="alert info">
          <InfoOutlineRoundedIcon />
          <span style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{joinNotice}</span>
        </p>
      ) : null}

      {isRejectedHistory ? (
        <p className="alert warning">
          <WarningAmberRoundedIcon />
          <span>가입 반려 이력이 있는 사용자입니다.</span>
        </p>
      ) : null}

      <p className="alert info">
        <InfoOutlineRoundedIcon />
        <span>닉네임은 선택입니다. 입력하지 않으면 기본 활동명이 자동으로 사용됩니다.</span>
      </p>

      <TextField
        placeholder="닉네임"
        value={nickname}
        onChange={handleNicknameChange}
        onKeyDown={(event) =>
          runInputAdornmentAction(event, handleCheckNickname, !nickname.trim() || isCheckingNickname)
        }
        fullWidth
        size="small"
        slotProps={{
          htmlInput: { minLength: 2 },
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <button
                  type="button"
                  className="button small action"
                  onClick={handleCheckNickname}
                  disabled={!nickname.trim() || isCheckingNickname}
                >
                  {isCheckingNickname ? <LoadingIndicator size={20} /> : null}
                  중복 확인
                </button>
              </InputAdornment>
            ),
          },
        }}
        error={Boolean(nicknameErrorMessage)}
        helperText={nicknameErrorMessage || nicknameSuccessMessage || ' '}
      />

      {joinQuestionStatus === 'enabled' ? (
        <Stack gap={2}>
          <p className="alert info">
            <InfoOutlineRoundedIcon />
            <span>다음 지문에 답해 주세요. (필수입력)</span>
          </p>
          {joinQuestions.map((question, index) => (
            <Stack key={question.id} gap={1.5}>
              <Typography variant="subtitle2">
                {`질문 ${index + 1}`}. {question.question}
              </Typography>

              {question.type === 'objective' ? (
                <RadioGroup
                  value={answers[question.id]?.selected_option ?? ''}
                  onChange={(event) => handleAnswerOptionChange(question.id, event)}
                >
                  {question.options.map((option, optionIndex) => (
                    <FormControlLabel
                      key={`${question.id}-${optionIndex}`}
                      value={option}
                      control={<Radio />}
                      label={option}
                    />
                  ))}
                </RadioGroup>
              ) : null}

              {question.type === 'subjective' && !question.allow_image ? (
                <TextField
                  placeholder="답변"
                  value={answers[question.id]?.answer_text ?? ''}
                  onChange={(event) => handleAnswerTextChange(question.id, event)}
                  fullWidth
                  multiline
                  minRows={3}
                  size="small"
                />
              ) : null}

              {question.type === 'subjective' && question.allow_image ? (
                <Stack gap={1.5}>
                  {answers[question.id]?.answer_image_url ? (
                    <Box
                      component="img"
                      src={answers[question.id]?.answer_image_url}
                      alt="답변 이미지"
                      sx={{
                        width: '100%',
                        height: 'auto',
                      }}
                    />
                  ) : null}

                  <Stack direction="row" gap={1}>
                    <Button component="label" className="button small action" disabled={Boolean(uploadingQuestionId)}>
                      {uploadingQuestionId === question.id ? <LoadingIndicator size={20} /> : null}
                      {answers[question.id]?.answer_image ? '이미지 교체' : '이미지 업로드'}
                      <VisuallyHiddenInput
                        type="file"
                        accept="image/webp,image/jpeg,image/png"
                        onChange={(event) => void handleAnswerImageChange(question.id, event)}
                      />
                    </Button>

                    {answers[question.id]?.answer_image ? (
                      <button
                        type="button"
                        className="button small cancel"
                        color="error"
                        onClick={() => void handleDeleteAnswerImage(question.id)}
                        disabled={Boolean(uploadingQuestionId)}
                      >
                        {uploadingQuestionId === question.id ? <LoadingIndicator size={20} /> : null}
                        이미지 삭제
                      </button>
                    ) : null}
                  </Stack>
                </Stack>
              ) : null}
            </Stack>
          ))}
        </Stack>
      ) : null}

      {errorMessage ? (
        <p className="alert error" role="alert">
          <ErrorOutlineRoundedIcon />
          <span>{errorMessage}</span>
        </p>
      ) : null}

      <Stack direction="row" justifyContent="flex-end">
        <button type="submit" className="button medium submit" disabled={isSubmitting || Boolean(uploadingQuestionId)}>
          {isSubmitting ? <LoadingIndicator size={20} /> : null}
          가입하기
        </button>
      </Stack>

      <FormErrorDialog
        open={Boolean(errorMessage)}
        title="가입 내용 확인"
        messages={[errorMessage]}
        onClose={() => setErrorMessage('')}
      />
    </Stack>
  );
}

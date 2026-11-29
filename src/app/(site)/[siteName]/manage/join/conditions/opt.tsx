'use client';

import { type JSX, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import AddCircleOutlineRoundedIcon from '@mui/icons-material/AddCircleOutlineRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import RemoveCircleOutlineRoundedIcon from '@mui/icons-material/RemoveCircleOutlineRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import {
  FormControlLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
  Tooltip,
} from '@mui/material';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { ko } from 'date-fns/locale';
import { normalizeText } from '@/lib/utils';
import { IOSSwitch } from '@/components/customUI/CustomizedSwitches';
import FormErrorDialog from '@/components/FormErrorDialog';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import PopupMessage from '@/components/PopupMessage';
import Container from '../../menu';
import styles from '@/app/manage.module.sass';

type InputChangeEvent = Parameters<NonNullable<JSX.IntrinsicElements['input']['onChange']>>[0];
type FormSubmitEvent = Parameters<NonNullable<JSX.IntrinsicElements['form']['onSubmit']>>[0];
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
  siteType?: string | null;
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
  };
  error?: string;
};

function createQuestionId() {
  return `join_question_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptyQuestion(): JoinQuestionRow {
  return {
    id: createQuestionId(),
    type: 'subjective',
    question: '',
    allow_image: false,
    options: [],
  };
}

function normalizeQuestionText(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}

function normalizeNoticeText(value: string) {
  return value
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n');
}

function parseDayValue(value: string) {
  if (!value) {
    return null;
  }

  const parts = value.split('-').map(Number);

  if (parts.length !== 3 || parts.some((part) => Number.isNaN(part))) {
    return null;
  }

  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function formatDayValue(value: Date | null) {
  if (!value) {
    return '';
  }

  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

type OptProps = { initialData: JoinResponse | null; initialError: string };

export default function Opt({ initialData, initialError }: OptProps) {
  const params = useParams();
  const router = useRouter();
  const siteName = normalizeText(params.siteName);

  const theme = useTheme();
  const isNotMobile = useMediaQuery(theme.breakpoints.up('lg'));
  const isMobile = !isNotMobile;

  const initialJoin = initialData?.join;
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [joinNotice, setJoinNotice] = useState(initialJoin?.join_notice ?? '');
  const [joinQuestionStatus, setJoinQuestionStatus] = useState<'enabled' | 'disabled'>(
    initialJoin?.join_question_status === 'enabled' ? 'enabled' : 'disabled',
  );
  const [joinQuestions, setJoinQuestions] = useState<JoinQuestionRow[]>(initialJoin?.join_questions ?? []);
  const [joinAcceptStatus, setJoinAcceptStatus] = useState<'enabled' | 'disabled' | 'period'>(
    initialJoin?.join_accept_status === 'disabled' || initialJoin?.join_accept_status === 'period'
      ? initialJoin.join_accept_status
      : 'enabled',
  );
  const [joinAcceptStartDay, setJoinAcceptStartDay] = useState(initialJoin?.join_accept_start_day ?? '');
  const [joinAcceptEndDay, setJoinAcceptEndDay] = useState(initialJoin?.join_accept_end_day ?? '');
  const [joinType, setJoinType] = useState<'open' | 'invite'>(initialJoin?.join_type === 'invite' ? 'invite' : 'open');
  const [policyPost, setPolicyPost] = useState<'comment_0' | 'comment_1' | 'comment_3' | 'comment_5'>('comment_1');
  const [policyComment, setPolicyComment] = useState<'estimate_0' | 'estimate_1' | 'estimate_3' | 'estimate_5'>(
    'estimate_0',
  );

  const [errorMessage, setErrorMessage] = useState(initialError);
  const [isErrorDialogOpen, setIsErrorDialogOpen] = useState(Boolean(initialError));
  const [questionErrors, setQuestionErrors] = useState<Record<string, string>>({});
  const [joinPeriodErrors, setJoinPeriodErrors] = useState({ start: '', end: '' });
  const [snackbarMessage, setSnackbarMessage] = useState('');

  function showError(message: string) {
    setErrorMessage(message);
    setIsErrorDialogOpen(true);
  }

  async function loadJoinConditions() {
    const response = await fetch(`/api/manage/join/conditions?siteName=${siteName}`, {
      method: 'GET',
      credentials: 'include',
    });

    const result = (await response.json()) as JoinResponse;

    if (response.status === 400 && result.error === '커뮤니티만 사용할 수 있습니다.') {
      router.replace(`/${siteName}/manage`);
      return;
    }

    if (!response.ok) {
      throw new Error(result.error ?? '가입 정보를 불러오지 못했습니다.');
    }

    if (result.siteType !== 'community') {
      router.replace(`/${siteName}/manage`);
      return;
    }

    if (!result.join) {
      throw new Error('가입 정보를 불러오지 못했습니다.');
    }

    setJoinNotice(result.join.join_notice ?? '');
    setJoinQuestionStatus(result.join.join_question_status === 'enabled' ? 'enabled' : 'disabled');
    setJoinQuestions(Array.isArray(result.join.join_questions) ? result.join.join_questions : []);
    setJoinAcceptStatus(
      result.join.join_accept_status === 'disabled' || result.join.join_accept_status === 'period'
        ? result.join.join_accept_status
        : 'enabled',
    );
    setJoinAcceptStartDay(result.join.join_accept_start_day ?? '');
    setJoinAcceptEndDay(result.join.join_accept_end_day ?? '');
    setJoinType(result.join.join_type === 'invite' ? 'invite' : 'open');
    setPolicyPost(
      result.join.policy_post === 'comment_0' ||
        result.join.policy_post === 'comment_1' ||
        result.join.policy_post === 'comment_3' ||
        result.join.policy_post === 'comment_5'
        ? result.join.policy_post
        : 'comment_1',
    );
    setPolicyComment(
      result.join.policy_comment === 'estimate_0' ||
        result.join.policy_comment === 'estimate_1' ||
        result.join.policy_comment === 'estimate_3' ||
        result.join.policy_comment === 'estimate_5'
        ? result.join.policy_comment
        : 'estimate_0',
    );
  }

  function handleJoinNoticeChange(event: InputChangeEvent) {
    setJoinNotice(event.currentTarget.value);
  }

  function handleJoinQuestionStatusChange(event: InputChangeEvent) {
    const nextValue = event.currentTarget.value;
    if (nextValue !== 'enabled' && nextValue !== 'disabled') {
      return;
    }

    setJoinQuestionStatus(nextValue);
  }

  function handleJoinAcceptStatusChange(event: InputChangeEvent) {
    const nextValue = event.currentTarget.value;
    if (nextValue !== 'enabled' && nextValue !== 'disabled' && nextValue !== 'period') {
      return;
    }

    setJoinAcceptStatus(nextValue);
  }

  function handleJoinTypeChange(event: InputChangeEvent) {
    const nextValue = event.currentTarget.value;
    if (nextValue !== 'open' && nextValue !== 'invite') {
      return;
    }

    setJoinType(nextValue);
  }

  function handlePolicyPostChange(event: TextFieldChangeEvent) {
    const nextValue = event.target.value;

    if (
      nextValue !== 'comment_0' &&
      nextValue !== 'comment_1' &&
      nextValue !== 'comment_3' &&
      nextValue !== 'comment_5'
    ) {
      return;
    }

    setPolicyPost(nextValue);
  }

  function handlePolicyCommentChange(event: TextFieldChangeEvent) {
    const nextValue = event.target.value;

    if (
      nextValue !== 'estimate_0' &&
      nextValue !== 'estimate_1' &&
      nextValue !== 'estimate_3' &&
      nextValue !== 'estimate_5'
    ) {
      return;
    }

    setPolicyComment(nextValue);
  }

  function handleQuestionTypeChange(questionId: string, nextType: 'subjective' | 'objective') {
    setJoinQuestions((previousQuestions) =>
      previousQuestions.map((question) =>
        question.id === questionId
          ? {
              ...question,
              type: nextType,
              options: nextType === 'objective' ? question.options : [],
              allow_image: nextType === 'subjective' ? question.allow_image : false,
            }
          : question,
      ),
    );
  }

  function handleQuestionTextChange(questionId: string, event: TextFieldChangeEvent) {
    const nextValue = event.currentTarget.value;

    setJoinQuestions((previousQuestions) =>
      previousQuestions.map((question) =>
        question.id === questionId
          ? {
              ...question,
              question: nextValue,
            }
          : question,
      ),
    );
  }

  function handleQuestionAllowImageChange(questionId: string, event: InputChangeEvent) {
    const nextChecked = event.currentTarget.checked;

    setJoinQuestions((previousQuestions) =>
      previousQuestions.map((question) =>
        question.id === questionId
          ? {
              ...question,
              allow_image: nextChecked,
            }
          : question,
      ),
    );
  }

  function handleAddQuestion() {
    setJoinQuestions((previousQuestions) => [...previousQuestions, createEmptyQuestion()]);
  }

  function handleDeleteQuestion(questionId: string) {
    setJoinQuestions((previousQuestions) => previousQuestions.filter((question) => question.id !== questionId));
  }

  function handleAddOption(questionId: string) {
    setJoinQuestions((previousQuestions) =>
      previousQuestions.map((question) =>
        question.id === questionId
          ? {
              ...question,
              options: [...question.options, ''],
            }
          : question,
      ),
    );
  }

  function handleOptionChange(questionId: string, optionIndex: number, event: TextFieldChangeEvent) {
    const nextValue = event.currentTarget.value;

    setJoinQuestions((previousQuestions) =>
      previousQuestions.map((question) =>
        question.id === questionId
          ? {
              ...question,
              options: question.options.map((option, index) => (index === optionIndex ? nextValue : option)),
            }
          : question,
      ),
    );
  }

  function handleDeleteOption(questionId: string, optionIndex: number) {
    setJoinQuestions((previousQuestions) =>
      previousQuestions.map((question) =>
        question.id === questionId
          ? {
              ...question,
              options: question.options.filter((_, index) => index !== optionIndex),
            }
          : question,
      ),
    );
  }

  async function handleSubmit(event: FormSubmitEvent) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    const normalizedQuestions = joinQuestions
      .map((question) => ({
        ...question,
        question: normalizeQuestionText(question.question),
        options: question.options.map((option) => normalizeQuestionText(option)).filter(Boolean),
        allow_image: question.type === 'subjective' ? question.allow_image : false,
      }))
      .filter((question) => question.question);

    if (joinQuestionStatus === 'enabled') {
      const nextQuestionErrors: Record<string, string> = {};

      joinQuestions.forEach((question) => {
        if (!normalizeQuestionText(question.question)) {
          nextQuestionErrors[`question-${question.id}`] = '질문 내용을 입력해주세요.';
        }

        if (question.type === 'objective') {
          if (question.options.length === 0) {
            nextQuestionErrors[`options-${question.id}`] = '객관식 문항의 선택지를 1개 이상 입력해주세요.';
          }

          question.options.forEach((option, optionIndex) => {
            if (!normalizeQuestionText(option)) {
              nextQuestionErrors[`option-${question.id}-${optionIndex}`] = '선택지 내용을 입력해주세요.';
            }
          });
        }
      });

      if (Object.keys(nextQuestionErrors).length > 0) {
        setQuestionErrors(nextQuestionErrors);
        showError(Object.values(nextQuestionErrors)[0]);
        return;
      }

      if (normalizedQuestions.length === 0) {
        showError('가입 질문을 1개 이상 입력해주세요.');
        return;
      }

      const hasInvalidObjectiveQuestion = normalizedQuestions.some(
        (question) => question.type === 'objective' && question.options.length === 0,
      );

      if (hasInvalidObjectiveQuestion) {
        showError('객관식 문항의 선택지는 1개 이상 입력해주세요.');
        return;
      }
    }

    if (joinAcceptStatus === 'period') {
      if (!joinAcceptStartDay || !joinAcceptEndDay) {
        setJoinPeriodErrors({
          start: joinAcceptStartDay ? '' : '시작일을 선택해주세요.',
          end: joinAcceptEndDay ? '' : '종료일을 선택해주세요.',
        });
        showError('가입불가 기간을 입력해주세요.');
        return;
      }

      if (joinAcceptStartDay > joinAcceptEndDay) {
        setJoinPeriodErrors({ start: '', end: '종료일은 시작일보다 빠를 수 없습니다.' });
        showError('종료일은 시작일보다 빠를 수 없습니다.');
        return;
      }
    }

    try {
      setErrorMessage('');
      setQuestionErrors({});
      setJoinPeriodErrors({ start: '', end: '' });
      setIsSubmitting(true);

      const response = await fetch('/api/manage/join/conditions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          siteName,
          joinNotice: normalizeNoticeText(joinNotice),
          joinQuestionStatus,
          joinQuestions: joinQuestionStatus === 'enabled' ? normalizedQuestions : [],
          joinAcceptStatus,
          joinAcceptStartDay: joinAcceptStatus === 'period' ? joinAcceptStartDay : null,
          joinAcceptEndDay: joinAcceptStatus === 'period' ? joinAcceptEndDay : null,
          joinType,
          policyPost,
          policyComment,
        }),
      });

      const result = (await response.json()) as JoinResponse;

      if (!response.ok) {
        throw new Error(result.error ?? '가입 정보 저장에 실패했습니다.');
      }

      await loadJoinConditions();
      setSnackbarMessage('저장되었습니다.');
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        showError(unknownError.message || '가입 정보 저장에 실패했습니다.');
      } else {
        showError('가입 정보 저장에 실패했습니다.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={ko}>
      <Container pageTitle="가입 관리" pageBack={`/${siteName}/manage`} menu="join">
        <div className={`container ${styles.container}`}>
          <div className={`content ${styles.content} ${styles['content-manage']}`}>
            <Stack component="form" gap={3} onSubmit={handleSubmit}>
              {errorMessage ? <div className={`paper paper-error ${styles.paper}`}>{errorMessage}</div> : null}
              <FormErrorDialog
                open={isErrorDialogOpen}
                title={
                  errorMessage.includes('가입 질문') ||
                  errorMessage.includes('질문 내용') ||
                  errorMessage.includes('선택지')
                    ? '가입 질문 확인'
                    : errorMessage.includes('기간') ||
                        errorMessage.includes('시작일') ||
                        errorMessage.includes('종료일')
                      ? '가입 기간 확인'
                      : null
                }
                messages={errorMessage ? [errorMessage] : []}
                onClose={() => setIsErrorDialogOpen(false)}
              />
              <div className={`paper ${styles.paper}`}>
                <Typography variant="subtitle2">가입 안내 문구</Typography>
                <TextField
                  value={joinNotice}
                  onChange={handleJoinNoticeChange}
                  fullWidth
                  multiline
                  minRows={4}
                  size="small"
                  slotProps={{ htmlInput: { 'aria-label': '가입 안내 문구' } }}
                />
              </div>

              <div className={`paper ${styles.paper}`}>
                <Typography id="manage-join-conditions-field-label" variant="subtitle2">
                  글 작성 정책
                </Typography>
                <TextField
                  select
                  value={policyPost}
                  onChange={handlePolicyPostChange}
                  fullWidth
                  size="small"
                  slotProps={{ select: { labelId: 'manage-join-conditions-field-label' } }}
                >
                  <MenuItem value="comment_0">
                    {policyPost === 'comment_0' ? (
                      <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                    ) : (
                      <i style={{ width: 14, height: 14, marginRight: 8 }} />
                    )}
                    가입 후 바로 글쓰기 가능
                  </MenuItem>
                  <MenuItem value="comment_1">
                    {policyPost === 'comment_1' ? (
                      <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                    ) : (
                      <i style={{ width: 14, height: 14, marginRight: 8 }} />
                    )}
                    댓글 1개 등록 후 글쓰기 가능
                  </MenuItem>
                  <MenuItem value="comment_3">
                    {policyPost === 'comment_3' ? (
                      <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                    ) : (
                      <i style={{ width: 14, height: 14, marginRight: 8 }} />
                    )}
                    댓글 3개 등록 후 글쓰기 가능
                  </MenuItem>
                  <MenuItem value="comment_5">
                    {policyPost === 'comment_5' ? (
                      <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                    ) : (
                      <i style={{ width: 14, height: 14, marginRight: 8 }} />
                    )}
                    댓글 5개 등록 후 글쓰기 가능
                  </MenuItem>
                </TextField>
              </div>

              <div className={`paper ${styles.paper}`}>
                <Typography id="manage-join-conditions-field-label-2" variant="subtitle2">
                  댓글 작성 정책
                </Typography>
                <TextField
                  select
                  value={policyComment}
                  onChange={handlePolicyCommentChange}
                  fullWidth
                  size="small"
                  slotProps={{ select: { labelId: 'manage-join-conditions-field-label-2' } }}
                >
                  <MenuItem value="estimate_0">
                    {policyComment === 'estimate_0' ? (
                      <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                    ) : (
                      <i style={{ width: 14, height: 14, marginRight: 8 }} />
                    )}
                    가입 후 바로 댓글쓰기 가능
                  </MenuItem>
                  <MenuItem value="estimate_1">
                    {policyComment === 'estimate_1' ? (
                      <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                    ) : (
                      <i style={{ width: 14, height: 14, marginRight: 8 }} />
                    )}
                    가입 6시간 이후 댓글쓰기 가능
                  </MenuItem>
                  <MenuItem value="estimate_3">
                    {policyComment === 'estimate_3' ? (
                      <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                    ) : (
                      <i style={{ width: 14, height: 14, marginRight: 8 }} />
                    )}
                    가입 12시간 이후 댓글쓰기 가능
                  </MenuItem>
                  <MenuItem value="estimate_5">
                    {policyComment === 'estimate_5' ? (
                      <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                    ) : (
                      <i style={{ width: 14, height: 14, marginRight: 8 }} />
                    )}
                    가입 24시간 이후 댓글쓰기 가능
                  </MenuItem>
                </TextField>
              </div>

              <div className={`paper ${styles.paper}`}>
                <Typography variant="subtitle2">가입 신청</Typography>
                <RadioGroup value={joinAcceptStatus} onChange={handleJoinAcceptStatusChange} row>
                  <FormControlLabel value="enabled" control={<Radio />} label="항상 받음" />
                  <FormControlLabel value="disabled" control={<Radio />} label="받지 않음" />
                  <FormControlLabel value="period" control={<Radio />} label="가입불가 기간설정" />
                </RadioGroup>
                {joinAcceptStatus === 'period' ? (
                  <Stack direction={isMobile ? 'row' : 'column'} gap={2}>
                    <Stack gap={1}>
                      <Typography variant="subtitle2">시작일</Typography>
                      <DatePicker
                        value={parseDayValue(joinAcceptStartDay)}
                        onChange={(value) => setJoinAcceptStartDay(formatDayValue(value))}
                        slotProps={{
                          textField: {
                            fullWidth: true,
                            size: 'small',
                            error: Boolean(joinPeriodErrors.start),
                            helperText: joinPeriodErrors.start,
                          },
                        }}
                      />
                    </Stack>
                    <Stack gap={1}>
                      <Typography variant="subtitle2">종료일</Typography>
                      <DatePicker
                        value={parseDayValue(joinAcceptEndDay)}
                        onChange={(value) => setJoinAcceptEndDay(formatDayValue(value))}
                        slotProps={{
                          textField: {
                            fullWidth: true,
                            size: 'small',
                            error: Boolean(joinPeriodErrors.end),
                            helperText: joinPeriodErrors.end,
                          },
                        }}
                      />
                    </Stack>
                  </Stack>
                ) : null}
              </div>

              <div className={`paper ${styles.paper}`}>
                <Typography variant="subtitle2">가입 방식</Typography>
                <RadioGroup value={joinType} onChange={handleJoinTypeChange} row>
                  <FormControlLabel value="open" control={<Radio />} label="오픈 가입" />
                  <FormControlLabel value="invite" control={<Radio />} label="초대가입" />
                </RadioGroup>
              </div>

              <div className={`paper ${styles.paper}`}>
                <Typography variant="subtitle2">가입 질문</Typography>
                <RadioGroup value={joinQuestionStatus} onChange={handleJoinQuestionStatusChange} row>
                  <FormControlLabel value="enabled" control={<Radio />} label="사용함" />
                  <FormControlLabel value="disabled" control={<Radio />} label="사용안함" />
                </RadioGroup>
                {joinQuestionStatus === 'enabled' ? (
                  <Stack gap={2}>
                    <p className="alert warning">
                      <WarningAmberRoundedIcon />
                      <span>답변 데이터 보호를 위해 저장된 가입 질문의 순서 변경은 제한됩니다.</span>
                    </p>

                    <p className="alert error" role="alert">
                      <ErrorOutlineRoundedIcon />
                      <span>
                        문항 순서 변경은 지원하지 않습니다. 필요한 경우 새 문항을 추가하고 기존 문항을 삭제해주세요.
                      </span>
                    </p>

                    <div className={`paper ${styles['paper-sub']}`}>
                      {joinQuestions.map((question, questionIndex) => (
                        <div key={question.id} className={styles['question-item']}>
                          <Stack gap={1}>
                            <Stack direction="row" justifyContent="space-between" alignItems="center">
                              <Typography variant="subtitle2">질문 {questionIndex + 1}</Typography>
                              <button
                                type="button"
                                onClick={() => handleDeleteQuestion(question.id)}
                                className="button small warning"
                              >
                                <DeleteOutlineIcon />
                              </button>
                            </Stack>

                            <Stack gap={1}>
                              <Typography id="manage-join-conditions-field-label-3" variant="subtitle2">
                                질문 유형
                              </Typography>
                              <TextField
                                select
                                value={question.type}
                                onChange={(event) =>
                                  handleQuestionTypeChange(
                                    question.id,
                                    event.target.value === 'objective' ? 'objective' : 'subjective',
                                  )
                                }
                                fullWidth
                                size="small"
                                slotProps={{ select: { labelId: 'manage-join-conditions-field-label-3' } }}
                              >
                                <MenuItem value="subjective">
                                  {question.type === 'subjective' ? (
                                    <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                                  ) : (
                                    <i style={{ width: 14, height: 14, marginRight: 8 }} />
                                  )}
                                  주관식
                                </MenuItem>
                                <MenuItem value="objective">
                                  {question.type === 'objective' ? (
                                    <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                                  ) : (
                                    <i style={{ width: 14, height: 14, marginRight: 8 }} />
                                  )}
                                  객관식
                                </MenuItem>
                              </TextField>
                            </Stack>

                            <Stack gap={1}>
                              <Typography variant="subtitle2">질문 내용</Typography>
                              <TextField
                                value={question.question}
                                onChange={(event) => {
                                  handleQuestionTextChange(question.id, event);
                                  setQuestionErrors((previousErrors) => {
                                    const nextErrors = { ...previousErrors };
                                    delete nextErrors[`question-${question.id}`];
                                    return nextErrors;
                                  });
                                }}
                                error={Boolean(questionErrors[`question-${question.id}`])}
                                helperText={questionErrors[`question-${question.id}`]}
                                fullWidth
                                multiline
                                minRows={2}
                                size="small"
                                slotProps={{ htmlInput: { 'aria-label': '질문 내용' } }}
                              />

                              {question.type === 'subjective' ? (
                                <FormControlLabel
                                  label={question.allow_image ? '이미지로 답변' : '텍스트로 답변'}
                                  control={
                                    <IOSSwitch
                                      sx={{ m: 1 }}
                                      checked={question.allow_image}
                                      onChange={(event) => handleQuestionAllowImageChange(question.id, event)}
                                    />
                                  }
                                />
                              ) : null}
                            </Stack>

                            {question.type === 'objective' ? (
                              <Stack gap={1}>
                                <Stack direction="row" alignItems="center">
                                  <Typography variant="subtitle2">선택지</Typography>
                                  <Tooltip title={`질문 ${questionIndex + 1}에 선택지 추가`}>
                                    <button
                                      type="button"
                                      className="button small close"
                                      onClick={() => handleAddOption(question.id)}
                                    >
                                      <AddCircleOutlineRoundedIcon />
                                    </button>
                                  </Tooltip>
                                </Stack>
                                {question.options.map((option, optionIndex) => (
                                  <Stack key={`${question.id}-${optionIndex}`} direction="row" gap={1}>
                                    <TextField
                                      placeholder={`문항 ${optionIndex + 1}`}
                                      value={option}
                                      onChange={(event) => {
                                        handleOptionChange(question.id, optionIndex, event);
                                        setQuestionErrors((previousErrors) => {
                                          const nextErrors = { ...previousErrors };
                                          delete nextErrors[`option-${question.id}-${optionIndex}`];
                                          delete nextErrors[`options-${question.id}`];
                                          return nextErrors;
                                        });
                                      }}
                                      error={Boolean(
                                        questionErrors[`option-${question.id}-${optionIndex}`] ||
                                        questionErrors[`options-${question.id}`],
                                      )}
                                      helperText={
                                        questionErrors[`option-${question.id}-${optionIndex}`] ||
                                        questionErrors[`options-${question.id}`]
                                      }
                                      fullWidth
                                      size="small"
                                    />
                                    <Tooltip title={`질문 ${questionIndex + 1}의 선택지 ${optionIndex + 1} 삭제`}>
                                      <button
                                        type="button"
                                        className={`button small close ${styles.remove}`}
                                        onClick={() => handleDeleteOption(question.id, optionIndex)}
                                      >
                                        <RemoveCircleOutlineRoundedIcon />
                                      </button>
                                    </Tooltip>
                                  </Stack>
                                ))}
                              </Stack>
                            ) : null}
                          </Stack>
                        </div>
                      ))}
                    </div>

                    <button type="button" className="button medium action" onClick={handleAddQuestion}>
                      질문 추가
                    </button>
                  </Stack>
                ) : null}
              </div>

              {isMobile ? (
                <div className={`${styles['button-top']} ${styles['button-action']}`}>
                  <button type="submit" className={`button ${styles.button}`} disabled={isSubmitting}>
                    {isSubmitting ? <LoadingIndicator size={20} /> : null}
                    저장
                  </button>
                </div>
              ) : (
                <Stack direction="row" justifyContent="flex-end">
                  <button type="submit" className="button medium submit" disabled={isSubmitting}>
                    {isSubmitting ? <LoadingIndicator size={20} /> : null}
                    저장
                  </button>
                </Stack>
              )}

              {errorMessage ? <div className={`paper paper-error ${styles.paper}`}>{errorMessage}</div> : null}
            </Stack>

            <PopupMessage
              open={Boolean(snackbarMessage)}
              message={snackbarMessage}
              onClose={() => setSnackbarMessage('')}
            />
          </div>
        </div>
      </Container>
    </LocalizationProvider>
  );
}

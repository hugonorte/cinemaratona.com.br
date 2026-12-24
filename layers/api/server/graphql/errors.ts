import { GraphQLError } from 'graphql'

/** Códigos de erro padronizados (seção 9.4) e o status HTTP correspondente. */
export const ERROR_STATUS = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  BAD_USER_INPUT: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  USERNAME_TAKEN: 409,
  RATE_LIMITED: 429,
  TMDB_UNAVAILABLE: 503,
  INTERNAL_SERVER_ERROR: 500,
} as const

export type ErrorCode = keyof typeof ERROR_STATUS

/**
 * Erro de domínio. É um GraphQLError, então o Yoga não o mascara; a extensão `http.status`
 * define o status HTTP da resposta. O frontend decide o texto a exibir por `extensions.code`.
 */
export class AppError extends GraphQLError {
  readonly code: ErrorCode

  constructor(code: ErrorCode, message: string) {
    super(message, { extensions: { code, http: { status: ERROR_STATUS[code] } } })
    this.code = code
    this.name = 'AppError'
  }
}

export const MESSAGES = {
  unauthenticated: 'Unauthenticated.',
  invalidCredentials: 'Invalid credentials',
  refreshNotFound: 'Refresh token not found',
  invalidRefresh: 'Invalid refresh token',
  rateLimited: 'Muitas tentativas. Tente novamente mais tarde.',
  emailTaken: 'E-mail já cadastrado.',
  usernameTaken: 'Este nome de usuário já existe no banco de dados do site. Escolha outro nome.',
  nameTooShort: 'O nome deve ter ao menos 3 caracteres.',
  usernameTooShort: 'O nome de usuário deve ter ao menos 3 caracteres.',
  usernameTooLong: 'O nome de usuário deve ter no máximo 30 caracteres.',
  usernameInvalidStart: 'O nome de usuário deve começar com uma letra (a-z).',
  usernameInvalidChars: 'Use apenas letras minúsculas (a-z), números (0-9) e underline (_).',
  usernameInvalidUnderscore: 'O nome de usuário não pode terminar com "_" nem conter "__".',
  usernameReserved: 'Este nome de usuário é reservado. Escolha outro nome.',
  passwordMismatch: 'As senhas informadas não conferem.',
  invalidResetToken: 'Este link de redefinição é inválido ou expirou. Solicite um novo.',
  turnstileFailed: 'Confirme a verificação de segurança e tente novamente.',
  registerRejected: 'Não foi possível concluir o cadastro. Tente novamente.',
  userNotFound: 'Usuário não encontrado.',
  movieNotFound: 'Filme não encontrado no TMDB.',
  tmdbUnavailable: 'Não foi possível obter os dados do filme agora. Tente novamente.',
  invalidRating: 'A nota deve ser um inteiro de 1 a 10.',
  invalidUsername: 'Nome de usuário inválido.',
  cannotFollowSelf: 'Você não pode seguir a si mesmo.',
  followBlocked: 'Não é possível seguir este usuário.',
  cannotRecommendSelf: 'Você não pode recomendar um filme para si mesmo.',
  recommendFriendOnly: 'Você só pode recomendar filmes para amigos que você segue.',
  activityNotFound: 'Atividade não encontrada.',
  cannotLikeRecommendation: 'Somente quem recebeu a recomendação pode curti-la.',
  rankingFull: 'O ranking já tem 100 filmes. Remova um para adicionar outro.',
  rankingMismatch: 'A nova ordem precisa ter exatamente os filmes do ranking.',
  invalidSearch: 'A busca deve ter de 2 a 100 caracteres.',
  invalidUserSearch: 'A busca deve ter de 2 a 60 caracteres.',
  invalidFriendSearch: 'A busca deve ter de 1 a 60 caracteres.',
  invalidGenre: 'Gênero inválido.',
  reviewNotFound: 'Review não encontrada.',
  cannotLikeOwnReview: 'Você não pode curtir a sua própria review.',
  invalidProvider: 'Streaming não suportado na Dica rápida.',
  forbiddenOrigin: 'Origem não permitida.',
  csrf: 'Requisição sem o header anti-CSRF.',
  internal: 'Erro interno. Tente novamente mais tarde.',
} as const

export const unauthenticated = (message: string = MESSAGES.unauthenticated) => new AppError('UNAUTHENTICATED', message)
export const badInput = (message: string) => new AppError('BAD_USER_INPUT', message)
export const notFound = (message: string) => new AppError('NOT_FOUND', message)
export const conflict = (message: string) => new AppError('CONFLICT', message)
export const usernameTaken = () => new AppError('USERNAME_TAKEN', MESSAGES.usernameTaken)
export const rateLimited = () => new AppError('RATE_LIMITED', MESSAGES.rateLimited)
export const tmdbUnavailable = () => new AppError('TMDB_UNAVAILABLE', MESSAGES.tmdbUnavailable)
export const forbidden = (message: string) => new AppError('FORBIDDEN', message)

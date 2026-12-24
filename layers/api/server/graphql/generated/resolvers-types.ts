import type { GraphQLResolveInfo } from 'graphql';
import type { UserParent, MovieParent, ReviewParent, FriendshipParent, FriendRecommendationParent, ActivityParent, RankedMovieParent, MovieListPageParent } from '../mappers.ts';
import type { GraphQLContext } from '../context.ts';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Omit<T, K extends keyof T> = Pick<T, Exclude<keyof T, K>>;
export type RequireFields<T, K extends keyof T> = Omit<T, K> & { [P in K]-?: NonNullable<T[P]> };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
};

export type Activity = {
  __typename?: 'Activity';
  created_at: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  /** true se o destinatário curtiu esta indicação de filme. */
  liked: Scalars['Boolean']['output'];
  /** Filme da interação (null em FOLLOW). */
  movie?: Maybe<Movie>;
  /** Nota dada (só em REVIEW e RATING), de 1 a 10. */
  rating?: Maybe<Scalars['Int']['output']>;
  /** Usuário seguido (só em FOLLOW). */
  target_user?: Maybe<User>;
  type: ActivityType;
};

export type ActivityPage = {
  __typename?: 'ActivityPage';
  has_more: Scalars['Boolean']['output'];
  items: Array<Activity>;
};

/** Tipo de interação registrada no histórico do usuário. */
export type ActivityType =
  /** Marcou um filme como favorito. */
  | 'FAVORITE'
  /** Passou a seguir outro usuário. */
  | 'FOLLOW'
  /** Adicionou um filme ao ranking pessoal. */
  | 'RANKING'
  /** Deu (ou alterou) uma nota, sem texto. */
  | 'RATING'
  /** Recebeu uma indicação de filme de um amigo (target_user = quem indicou). */
  | 'RECOMMENDATION'
  /** Recebeu uma curtida numa indicação de filme enviada (target_user = quem curtiu). */
  | 'REC_LIKED'
  /** Escreveu (ou alterou) uma review com texto. */
  | 'REVIEW'
  /** Curtiu a review de outro usuário (target_user = autor da review). */
  | 'REVIEW_LIKE'
  /** Recebeu uma curtida numa review (target_user = quem curtiu). */
  | 'REVIEW_LIKED'
  /** Adicionou um filme à lista 'quero assistir'. */
  | 'TO_WATCH'
  /** Marcou um filme como assistido. */
  | 'WATCHED';

export type AuthPayload = {
  __typename?: 'AuthPayload';
  user: User;
};

export type CastMember = {
  __typename?: 'CastMember';
  /** Personagem (no idioma original dos créditos do TMDB). */
  character?: Maybe<Scalars['String']['output']>;
  /** ID da pessoa no TMDB. */
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  /** Caminho relativo da foto no TMDB (ex.: /abc.jpg). */
  profile_path?: Maybe<Scalars['String']['output']>;
};

export type CreateReviewInput = {
  /** ID do TMDB. */
  movie_id_from_api: Scalars['ID']['input'];
  /** Inteiro de 1 a 10. */
  rating: Scalars['Int']['input'];
  review?: InputMaybe<Scalars['String']['input']>;
};

export type CrewMember = {
  __typename?: 'CrewMember';
  /** ID da pessoa no TMDB. */
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
};

export type FriendRecommendation = {
  __typename?: 'FriendRecommendation';
  created_at: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  reason: Scalars['String']['output'];
  recommendedUser: User;
  recommended_user_id: Scalars['ID']['output'];
  score: Scalars['Int']['output'];
  updated_at: Scalars['String']['output'];
  user: User;
  user_id: Scalars['ID']['output'];
};

export type Friendship = {
  __typename?: 'Friendship';
  created_at: Scalars['String']['output'];
  friend: User;
  friend_id: Scalars['ID']['output'];
  id: Scalars['ID']['output'];
  status: Scalars['String']['output'];
  updated_at: Scalars['String']['output'];
  user: User;
  user_id: Scalars['ID']['output'];
};

export type GeneralMovieInput = {
  /** ID do TMDB. */
  movie_id_from_api: Scalars['ID']['input'];
};

export type Genre = {
  __typename?: 'Genre';
  id: Scalars['ID']['output'];
  /** Nome no idioma da requisição. */
  name: Scalars['String']['output'];
};

export type HomeMovieList =
  | 'POPULAR'
  | 'TOP_RATED';

/** Idiomas suportados. Valores de enum GraphQL não aceitam hífen; o mapeamento para os códigos é fixo. */
export type Locale =
  /** en-US */
  | 'EN_US'
  /** es-ES */
  | 'ES_ES'
  /** pt-BR (padrão) */
  | 'PT_BR';

export type Movie = {
  __typename?: 'Movie';
  /** Caminho relativo da imagem de fundo no TMDB. */
  backdrop_path?: Maybe<Scalars['String']['output']>;
  /** Quando o filme foi gravado no MySQL. */
  created_at?: Maybe<Scalars['String']['output']>;
  /**
   * Direção e elenco (até 30 pessoas, na ordem dos créditos). null se o TMDB estiver indisponível
   * para um filme gravado antes de os créditos serem guardados.
   */
  credits?: Maybe<MovieCredits>;
  genres: Array<Genre>;
  /** ID do TMDB. */
  id: Scalars['ID']['output'];
  /** Idioma dos textos retornados (título, sinopse, tagline, gêneros, pôster). */
  locale: Locale;
  /** ID do TMDB (mesmo valor de id, mantido por compatibilidade). */
  movie_id_from_api: Scalars['ID']['output'];
  /** Códigos de país (ISO 3166-1), ex.: US, BR. */
  origin_country: Array<Scalars['String']['output']>;
  original_language?: Maybe<Scalars['String']['output']>;
  original_title?: Maybe<Scalars['String']['output']>;
  /** Sinopse. */
  overview?: Maybe<Scalars['String']['output']>;
  /** Caminho relativo do pôster do idioma no TMDB (ex.: /abc.jpg). Mesmo valor de poster_path. */
  poster?: Maybe<Scalars['String']['output']>;
  /** Caminho relativo do pôster do idioma no TMDB (nome usado pela API do TMDB). */
  poster_path?: Maybe<Scalars['String']['output']>;
  /** Data no formato AAAA-MM-DD. */
  release_date?: Maybe<Scalars['String']['output']>;
  /** Duração em minutos. */
  runtime?: Maybe<Scalars['Int']['output']>;
  /**
   * Onde assistir no Brasil, por assinatura (streaming). Renovado do TMDB a cada
   * TMDB_PROVIDERS_TTL_SECONDS. null se nunca foi possível buscar (TMDB indisponível).
   */
  streaming_br?: Maybe<MovieStreaming>;
  tagline?: Maybe<Scalars['String']['output']>;
  title: Scalars['String']['output'];
  /** true se o título ou a sinopse vieram de outro idioma por falta de tradução (seção 8.4). */
  translation_fallback: Scalars['Boolean']['output'];
  updated_at?: Maybe<Scalars['String']['output']>;
  vote_average?: Maybe<Scalars['Float']['output']>;
  vote_count?: Maybe<Scalars['Int']['output']>;
};

export type MovieCredits = {
  __typename?: 'MovieCredits';
  cast: Array<CastMember>;
  directors: Array<CrewMember>;
};

/** Os critérios aplicados, com nomes no idioma da requisição (para o título da página). */
export type MovieListCriteria = {
  __typename?: 'MovieListCriteria';
  cast?: Maybe<MovieListCriterion>;
  country?: Maybe<Scalars['String']['output']>;
  crew?: Maybe<MovieListCriterion>;
  genre?: Maybe<MovieListCriterion>;
  list?: Maybe<MovieListKind>;
  provider?: Maybe<MovieListCriterion>;
  sort?: Maybe<MovieListSort>;
  year?: Maybe<Scalars['Int']['output']>;
};

/** Pessoa, gênero ou streaming de um critério; name é null se não for encontrado. */
export type MovieListCriterion = {
  __typename?: 'MovieListCriterion';
  id: Scalars['ID']['output'];
  name?: Maybe<Scalars['String']['output']>;
};

/** Critérios da listagem genérica. Os IDs são do TMDB. */
export type MovieListFilter = {
  /** Pessoa no elenco (ator ou atriz). */
  cast_id?: InputMaybe<Scalars['ID']['input']>;
  /** País de origem (ISO 3166-1, ex.: BR). */
  country?: InputMaybe<Scalars['String']['input']>;
  /** Pessoa na equipe (ex.: diretor). */
  crew_id?: InputMaybe<Scalars['ID']['input']>;
  genre_id?: InputMaybe<Scalars['ID']['input']>;
  /** Lista pronta; não se combina com os demais critérios. */
  list?: InputMaybe<MovieListKind>;
  /** Streaming por assinatura no Brasil. */
  provider_id?: InputMaybe<Scalars['ID']['input']>;
  sort?: InputMaybe<MovieListSort>;
  /** Ano de lançamento. */
  year?: InputMaybe<Scalars['Int']['input']>;
};

/** Lista pronta do TMDB, região BR. */
export type MovieListKind =
  /** Lançamentos em cartaz (/movie/now_playing). */
  | 'NOW_PLAYING'
  /** Em alta (/movie/popular). */
  | 'POPULAR'
  /** Melhores médias (/movie/top_rated). */
  | 'TOP_RATED';

export type MovieListPage = {
  __typename?: 'MovieListPage';
  criteria: MovieListCriteria;
  page: Scalars['Int']['output'];
  results: Array<MovieSummary>;
  total_pages: Scalars['Int']['output'];
};

export type MovieListSort =
  /** Lançados mais recentemente primeiro (até hoje). */
  | 'NEWEST'
  /** Mais populares primeiro (padrão). */
  | 'POPULARITY'
  /** Maior nota primeiro (com um mínimo de votos). */
  | 'RATING';

export type MoviePage = {
  __typename?: 'MoviePage';
  has_more: Scalars['Boolean']['output'];
  movies: Array<Movie>;
  total: Scalars['Int']['output'];
};

export type MovieSearchPage = {
  __typename?: 'MovieSearchPage';
  page: Scalars['Int']['output'];
  results: Array<MovieSearchResult>;
  total_pages: Scalars['Int']['output'];
};

/** Resultado de busca (direto do TMDB, no idioma da requisição). */
export type MovieSearchResult = {
  __typename?: 'MovieSearchResult';
  /** ID do TMDB. */
  id: Scalars['ID']['output'];
  original_title?: Maybe<Scalars['String']['output']>;
  poster_path?: Maybe<Scalars['String']['output']>;
  /** Data no formato AAAA-MM-DD. */
  release_date?: Maybe<Scalars['String']['output']>;
  title: Scalars['String']['output'];
  /** Nota média no TMDB (0–10). */
  vote_average?: Maybe<Scalars['Float']['output']>;
};

export type MovieStreaming = {
  __typename?: 'MovieStreaming';
  /** Página do TMDB (dados da JustWatch) com os links para cada serviço. */
  link?: Maybe<Scalars['String']['output']>;
  /** Serviços em ordem de destaque do TMDB; lista vazia se o filme não está em nenhum. */
  providers: Array<StreamingProvider>;
};

/** Filme de uma lista do TMDB (dados da própria lista, sem gravar o filme). */
export type MovieSummary = {
  __typename?: 'MovieSummary';
  /** Gêneros no idioma da requisição. */
  genres: Array<Genre>;
  /** ID do TMDB. */
  id: Scalars['ID']['output'];
  original_title?: Maybe<Scalars['String']['output']>;
  overview?: Maybe<Scalars['String']['output']>;
  poster_path?: Maybe<Scalars['String']['output']>;
  /** Data no formato AAAA-MM-DD. */
  release_date?: Maybe<Scalars['String']['output']>;
  title: Scalars['String']['output'];
  /** Nota média no TMDB (0–10). */
  vote_average?: Maybe<Scalars['Float']['output']>;
};

export type MoviesToBeWatchedPayload = {
  __typename?: 'MoviesToBeWatchedPayload';
  movies: Array<Movie>;
  total: Scalars['Int']['output'];
};

export type Mutation = {
  __typename?: 'Mutation';
  /** Adiciona o filme no fim do ranking do usuário autenticado (idempotente; máximo 100). Retorna o ranking. */
  addMovieToRanking: Array<RankedMovie>;
  createReview: Review;
  createUser: User;
  /**
   * O usuário autenticado passa a seguir user_id (na hora, sem pedido): para ele, user_id vira
   * "amigo"; para user_id, ele vira "seguidor". Idempotente. Retorna o usuário seguido.
   */
  followUser: User;
  /**
   * Curte uma indicação de filme recebida (somente o destinatário). Na primeira curtida, registra
   * no feed de quem enviou a indicação. Retorna a atividade atualizada.
   */
  likeRecommendation: Activity;
  /**
   * Curte a review (idempotente; não vale para a própria review). A primeira curtida entra no
   * feed de quem curtiu e no de quem escreveu. Retorna a review.
   */
  likeReview: Review;
  /** Define os cookies HttpOnly de sessão. */
  login: AuthPayload;
  /** Revoga a sessão atual e apaga os cookies. Sempre retorna true. */
  logout: Scalars['Boolean']['output'];
  /** Adiciona o filme aos favoritos do usuário autenticado (idempotente). */
  markMovieAsFavorite: UserMoviePayload;
  markMovieAsMovieToBeWatched: UserMoviePayload;
  markMovieAsWatched: UserMoviePayload;
  /**
   * Recomenda um filme para um único amigo que o usuário autenticado segue. Registra a indicação
   * no feed do amigo destinatário (visível apenas para ele).
   */
  recommendMovieToFriend: Scalars['Boolean']['output'];
  /** Renova a sessão a partir do cookie HttpOnly de refresh. */
  refreshToken: AuthPayload;
  /** Remove o filme do ranking e renumera as posições (idempotente). Retorna o ranking. */
  removeMovieFromRanking: Array<RankedMovie>;
  /**
   * Nova ordem completa do ranking (IDs do TMDB, do 1º ao último). Precisa ter exatamente os
   * filmes do ranking atual. Retorna o ranking.
   */
  reorderMovieRanking: Array<RankedMovie>;
  /** Envia link de redefinição de senha por e-mail (sempre retorna true para evitar enumeração). */
  requestPasswordReset: Scalars['Boolean']['output'];
  /** Redefine a senha usando token de uso único enviado por e-mail e invalida sessões antigas. */
  resetPassword: Scalars['Boolean']['output'];
  /** Deixa de seguir user_id (idempotente). Retorna o usuário. */
  unfollowUser: User;
  /** Desfaz a curtida de uma indicação de filme recebida (somente o destinatário). Retorna a atividade. */
  unlikeRecommendation: Activity;
  /** Desfaz a curtida (idempotente). O feed não muda. Retorna a review. */
  unlikeReview: Review;
  /** Remove o filme dos favoritos do usuário autenticado (idempotente). */
  unmarkMovieAsFavorite: UserMoviePayload;
  /** Remove o filme da lista 'quero assistir' (idempotente). O histórico não muda. */
  unmarkMovieAsMovieToBeWatched: UserMoviePayload;
  /** Desmarca o filme como assistido (idempotente). O histórico não muda. */
  unmarkMovieAsWatched: UserMoviePayload;
  /** Altera a preferência global de idioma do usuário autenticado. */
  updateMyLocale: User;
};


export type MutationAddMovieToRankingArgs = {
  input: GeneralMovieInput;
};


export type MutationCreateReviewArgs = {
  input: CreateReviewInput;
};


export type MutationCreateUserArgs = {
  input: RegisterInput;
};


export type MutationFollowUserArgs = {
  user_id: Scalars['ID']['input'];
};


export type MutationLikeRecommendationArgs = {
  activity_id: Scalars['ID']['input'];
};


export type MutationLikeReviewArgs = {
  review_id: Scalars['ID']['input'];
};


export type MutationLoginArgs = {
  email: Scalars['String']['input'];
  password: Scalars['String']['input'];
};


export type MutationMarkMovieAsFavoriteArgs = {
  input: GeneralMovieInput;
};


export type MutationMarkMovieAsMovieToBeWatchedArgs = {
  input: GeneralMovieInput;
};


export type MutationMarkMovieAsWatchedArgs = {
  input: GeneralMovieInput;
};


export type MutationRecommendMovieToFriendArgs = {
  input: RecommendMovieInput;
};


export type MutationRemoveMovieFromRankingArgs = {
  input: GeneralMovieInput;
};


export type MutationReorderMovieRankingArgs = {
  movie_ids: Array<Scalars['ID']['input']>;
};


export type MutationRequestPasswordResetArgs = {
  input: RequestPasswordResetInput;
};


export type MutationResetPasswordArgs = {
  input: ResetPasswordInput;
};


export type MutationUnfollowUserArgs = {
  user_id: Scalars['ID']['input'];
};


export type MutationUnlikeRecommendationArgs = {
  activity_id: Scalars['ID']['input'];
};


export type MutationUnlikeReviewArgs = {
  review_id: Scalars['ID']['input'];
};


export type MutationUnmarkMovieAsFavoriteArgs = {
  input: GeneralMovieInput;
};


export type MutationUnmarkMovieAsMovieToBeWatchedArgs = {
  input: GeneralMovieInput;
};


export type MutationUnmarkMovieAsWatchedArgs = {
  input: GeneralMovieInput;
};


export type MutationUpdateMyLocaleArgs = {
  locale: Locale;
};

export type Query = {
  __typename?: 'Query';
  TotalEvaluatedMoviesByUser?: Maybe<TotalEvaluatedMoviesByUserPayload>;
  /** true se o filme está na lista 'quero assistir' de user_id e é visível para quem pergunta. */
  checkUserAddedMovieToList?: Maybe<Scalars['Boolean']['output']>;
  /** true se o filme está nos favoritos de user_id e é visível para quem pergunta. */
  checkUserFavoritedMovie?: Maybe<Scalars['Boolean']['output']>;
  /** true se o filme está na lista de assistidos de user_id e é visível para quem pergunta. */
  checkUserWatchedMovie?: Maybe<Scalars['Boolean']['output']>;
  /** true se o nome de usuário escolhido está livre para cadastro (sujeito a rate limit e regras de formato). */
  checkUsernameAvailability: Scalars['Boolean']['output'];
  /** Filmes favoritos de user_id, do mais recente para o mais antigo. Paginação como userActivity. */
  favoriteMoviesByUser: MoviePage;
  /** Quem user_id segue (amigos), por nome. Público. Paginação como userActivity. */
  followingByUser: UserPage;
  getAllMoviesToBeWatched: MoviesToBeWatchedPayload;
  /**
   * Lista da home, como o frontend antigo: POPULAR ("Filmes que estão em alta", /movie/popular)
   * ou TOP_RATED ("Filmes Preferidos dos Usuários", /movie/top_rated), região BR, no idioma da
   * requisição. Guardada no MySQL e renovada do TMDB a cada TMDB_LISTS_TTL_SECONDS.
   */
  homeMovies: Array<MovieSummary>;
  /** Usuário autenticado. Requer autenticação. */
  me?: Maybe<User>;
  /**
   * Detalhes de um filme pelo ID do TMDB (clique no card), no idioma da requisição (seção 8.1).
   * Aplica a regra de negócio central: MySQL primeiro; se não existir, busca no TMDB e salva os três idiomas.
   */
  movie: Movie;
  /** Gêneros de filme no idioma da requisição, por nome. */
  movieGenres: Array<Genre>;
  /**
   * Listagem genérica de filmes (página /filmes), 20 por página, no idioma da requisição. Os
   * critérios de filter se combinam (ex.: gênero + ano + streaming); filter.list (lista pronta do
   * TMDB) não se combina com nenhum outro. Não grava nada. page: de 1 a 500.
   */
  movieList: MovieListPage;
  /** Ranking pessoal de user_id (até 100 filmes), na ordem escolhida por ele. Público. */
  movieRankingByUser: Array<RankedMovie>;
  /** Nota e review do usuário autenticado para o filme (null se não avaliou ou sem sessão). */
  myReview?: Maybe<Review>;
  /**
   * Dica rápida: filmes do gênero disponíveis no streaming (assinatura, Brasil) com nota a partir
   * de 8 e ao menos 250 votos no TMDB, da maior nota para a menor (20 por página). provider_id
   * precisa ser um dos streamings da Dica rápida. Não grava nada.
   */
  quickTip: MovieSearchPage;
  /** Todas as avaliações de user_id (com ou sem texto), da mais recente para a mais antiga. Paginação como userActivity. */
  ratedMoviesByUser: ReviewPage;
  /**
   * Até 4 filmes relacionados a movie_id (ID do TMDB), no idioma da requisição, preenchidos nesta
   * ordem: do ator principal, do diretor, do segundo ator principal e do mesmo gênero. Sem o próprio
   * filme e sem repetir. Lista vazia se o filme ainda não estiver gravado.
   */
  relatedMovies: Array<MovieSearchResult>;
  /** Reviews com texto escritas por user_id, da mais recente para a mais antiga. Paginação como userActivity. */
  reviewsByUser: ReviewPage;
  /**
   * Busca filmes por título no TMDB, no idioma da requisição (20 por página). Não grava nada:
   * o filme só entra no banco quando o usuário age sobre ele. query: de 2 a 100 caracteres.
   */
  searchMovies: MovieSearchPage;
  /**
   * Busca apenas entre os amigos que o usuário autenticado segue (por nome ou @username, 1 a 60
   * caracteres). Requer autenticação. Usado para recomendar filmes sem permitir spam.
   */
  searchMyFriends: UserPage;
  /**
   * Busca usuários para seguir, por nome ou @username (de 2 a 60 caracteres; ignora maiúsculas e
   * acentos), sem o próprio usuário. Requer autenticação. Paginação como userActivity.
   */
  searchUsers: UserPage;
  /**
   * Histórico de interações de user_id (feed do perfil), do mais recente para o mais antigo.
   * Paginação: offset (padrão 0) e limit (padrão 5, máximo 50).
   */
  userActivity: ActivityPage;
  /** Perfil público pelo username (URL /perfil/{username}). null se não existir. Não exige autenticação. */
  userByUsername?: Maybe<User>;
  /**
   * Filmes assistidos (WATCHED) ou da lista "quero assistir" (TO_WATCH) de user_id, do mais
   * recente para o mais antigo, visíveis para quem pergunta. Paginação como userActivity.
   */
  userMovieList: MoviePage;
  watchedMoviesByUser: WatchedMoviesPayload;
};


export type QueryTotalEvaluatedMoviesByUserArgs = {
  user_id: Scalars['ID']['input'];
};


export type QueryCheckUserAddedMovieToListArgs = {
  movie_id: Scalars['ID']['input'];
  user_id: Scalars['ID']['input'];
};


export type QueryCheckUserFavoritedMovieArgs = {
  movie_id: Scalars['ID']['input'];
  user_id: Scalars['ID']['input'];
};


export type QueryCheckUserWatchedMovieArgs = {
  movie_id: Scalars['ID']['input'];
  user_id: Scalars['ID']['input'];
};


export type QueryCheckUsernameAvailabilityArgs = {
  username: Scalars['String']['input'];
};


export type QueryFavoriteMoviesByUserArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  user_id: Scalars['ID']['input'];
};


export type QueryFollowingByUserArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  user_id: Scalars['ID']['input'];
};


export type QueryGetAllMoviesToBeWatchedArgs = {
  user_id: Scalars['ID']['input'];
};


export type QueryHomeMoviesArgs = {
  list: HomeMovieList;
};


export type QueryMovieArgs = {
  id: Scalars['ID']['input'];
};


export type QueryMovieListArgs = {
  filter: MovieListFilter;
  page?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryMovieRankingByUserArgs = {
  user_id: Scalars['ID']['input'];
};


export type QueryMyReviewArgs = {
  movie_id: Scalars['ID']['input'];
};


export type QueryQuickTipArgs = {
  genre_id: Scalars['ID']['input'];
  page?: InputMaybe<Scalars['Int']['input']>;
  provider_id: Scalars['ID']['input'];
};


export type QueryRatedMoviesByUserArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  user_id: Scalars['ID']['input'];
};


export type QueryRelatedMoviesArgs = {
  movie_id: Scalars['ID']['input'];
};


export type QueryReviewsByUserArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  user_id: Scalars['ID']['input'];
};


export type QuerySearchMoviesArgs = {
  page?: InputMaybe<Scalars['Int']['input']>;
  query: Scalars['String']['input'];
};


export type QuerySearchMyFriendsArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  query: Scalars['String']['input'];
};


export type QuerySearchUsersArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  query: Scalars['String']['input'];
};


export type QueryUserActivityArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  user_id: Scalars['ID']['input'];
};


export type QueryUserByUsernameArgs = {
  username: Scalars['String']['input'];
};


export type QueryUserMovieListArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  list: UserMovieList;
  offset?: InputMaybe<Scalars['Int']['input']>;
  user_id: Scalars['ID']['input'];
};


export type QueryWatchedMoviesByUserArgs = {
  user_id: Scalars['ID']['input'];
};

export type RankedMovie = {
  __typename?: 'RankedMovie';
  movie: Movie;
  /** Posição no ranking, de 1 a 100. */
  position: Scalars['Int']['output'];
  /** Nota (1–10) que o dono do ranking deu ao filme, se deu (e é pública). */
  rating?: Maybe<Scalars['Int']['output']>;
};

export type RecommendMovieInput = {
  /** ID do amigo seguido que receberá a indicação. */
  friend_id: Scalars['ID']['input'];
  /** ID do TMDB. */
  movie_id_from_api: Scalars['ID']['input'];
};

export type RegisterInput = {
  email: Scalars['String']['input'];
  /** Opcional. Milissegundos entre exibir o formulário e enviá-lo. */
  form_elapsed_ms?: InputMaybe<Scalars['Int']['input']>;
  /** Opcional. Se omitido, usa o idioma da requisição (seção 8.1). */
  locale?: InputMaybe<Locale>;
  name: Scalars['String']['input'];
  password: Scalars['String']['input'];
  /** Opcional em chamadas diretas da API; quando enviado, deve ser idêntico a password. */
  password_confirmation?: InputMaybe<Scalars['String']['input']>;
  /** Token do Cloudflare Turnstile (obrigatório quando TURNSTILE_SECRET_KEY está configurado). */
  turnstile_token?: InputMaybe<Scalars['String']['input']>;
  username: Scalars['String']['input'];
  /** Reservado: deve ficar vazio ou ser omitido. */
  website?: InputMaybe<Scalars['String']['input']>;
};

export type RequestPasswordResetInput = {
  email: Scalars['String']['input'];
  /** Token do Cloudflare Turnstile (obrigatório quando TURNSTILE_SECRET_KEY está configurado). */
  turnstile_token?: InputMaybe<Scalars['String']['input']>;
};

export type ResetPasswordInput = {
  password: Scalars['String']['input'];
  password_confirmation: Scalars['String']['input'];
  token: Scalars['String']['input'];
};

export type Review = {
  __typename?: 'Review';
  created_at: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  /** true se quem pergunta curtiu a review (false para anônimos). */
  liked_by_viewer: Scalars['Boolean']['output'];
  /** Quantas curtidas a review tem. */
  likes_count: Scalars['Int']['output'];
  /** O filme avaliado, no idioma da requisição. */
  movie: Movie;
  /** ID do TMDB. */
  movie_id: Scalars['ID']['output'];
  /** Inteiro de 1 a 10. */
  rating?: Maybe<Scalars['Int']['output']>;
  review?: Maybe<Scalars['String']['output']>;
  updated_at: Scalars['String']['output'];
  user_id?: Maybe<Scalars['ID']['output']>;
};

export type ReviewPage = {
  __typename?: 'ReviewPage';
  has_more: Scalars['Boolean']['output'];
  items: Array<Review>;
  total: Scalars['Int']['output'];
};

export type StreamingProvider = {
  __typename?: 'StreamingProvider';
  /** ID do serviço no TMDB (ex.: 8 = Netflix). */
  id: Scalars['ID']['output'];
  /** Caminho relativo do logo no TMDB. */
  logo_path?: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
};

export type TotalEvaluatedMoviesByUserPayload = {
  __typename?: 'TotalEvaluatedMoviesByUserPayload';
  total: Scalars['Int']['output'];
  user_id: Scalars['ID']['output'];
};

export type User = {
  __typename?: 'User';
  created_at: Scalars['String']['output'];
  /** Visível somente para o próprio usuário; para os demais, retorna null. */
  email?: Maybe<Scalars['String']['output']>;
  /** true se quem pergunta segue este usuário (false para anônimos e para o próprio usuário). */
  followed_by_viewer: Scalars['Boolean']['output'];
  /** Quantos seguidores este usuário tem. */
  followers_count: Scalars['Int']['output'];
  /** Quantas pessoas este usuário segue (amigos). */
  following_count: Scalars['Int']['output'];
  friendRequestsReceived: Array<Friendship>;
  friendRequestsSent: Array<Friendship>;
  /** Quem este usuário segue. Visível somente para o próprio usuário. */
  friends: Array<User>;
  id: Scalars['ID']['output'];
  /** Preferência global de idioma. Visível somente para o próprio usuário; para os demais, retorna null. */
  locale?: Maybe<Locale>;
  name: Scalars['String']['output'];
  recommendations: Array<FriendRecommendation>;
  updated_at: Scalars['String']['output'];
  /** Identificador público e único do perfil: [a-z0-9_-], até 30 caracteres. */
  username: Scalars['String']['output'];
};

/** Listas de filmes do usuário que podem ser paginadas por userMovieList. */
export type UserMovieList =
  | 'TO_WATCH'
  | 'WATCHED';

export type UserMoviePayload = {
  __typename?: 'UserMoviePayload';
  /** ID do TMDB. */
  movie_id: Scalars['ID']['output'];
  user_id: Scalars['ID']['output'];
};

export type UserPage = {
  __typename?: 'UserPage';
  has_more: Scalars['Boolean']['output'];
  items: Array<User>;
  total: Scalars['Int']['output'];
};

export type WatchedMoviesPayload = {
  __typename?: 'WatchedMoviesPayload';
  movies: Array<Movie>;
  total: Scalars['Int']['output'];
};



export type ResolverTypeWrapper<T> = Promise<T> | T;


export type ResolverWithResolve<TResult, TParent, TContext, TArgs> = {
  resolve: ResolverFn<TResult, TParent, TContext, TArgs>;
};
export type Resolver<TResult, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> = ResolverFn<TResult, TParent, TContext, TArgs> | ResolverWithResolve<TResult, TParent, TContext, TArgs>;

export type ResolverFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => Promise<TResult> | TResult;

export type SubscriptionSubscribeFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => AsyncIterable<TResult> | Promise<AsyncIterable<TResult>>;

export type SubscriptionResolveFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;

export interface SubscriptionSubscriberObject<TResult, TKey extends string, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<{ [key in TKey]: TResult }, TParent, TContext, TArgs>;
  resolve?: SubscriptionResolveFn<TResult, { [key in TKey]: TResult }, TContext, TArgs>;
}

export interface SubscriptionResolverObject<TResult, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<any, TParent, TContext, TArgs>;
  resolve: SubscriptionResolveFn<TResult, any, TContext, TArgs>;
}

export type SubscriptionObject<TResult, TKey extends string, TParent, TContext, TArgs> =
  | SubscriptionSubscriberObject<TResult, TKey, TParent, TContext, TArgs>
  | SubscriptionResolverObject<TResult, TParent, TContext, TArgs>;

export type SubscriptionResolver<TResult, TKey extends string, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> =
  | ((...args: any[]) => SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>)
  | SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>;

export type TypeResolveFn<TTypes, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>> = (
  parent: TParent,
  context: TContext,
  info: GraphQLResolveInfo
) => Maybe<TTypes> | Promise<Maybe<TTypes>>;

export type IsTypeOfResolverFn<T = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>> = (obj: T, context: TContext, info: GraphQLResolveInfo) => boolean | Promise<boolean>;

export type NextResolverFn<T> = () => Promise<T>;

export type DirectiveResolverFn<TResult = Record<PropertyKey, never>, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> = (
  next: NextResolverFn<TResult>,
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;





/** Mapping between all available schema types and the resolvers types */
export type ResolversTypes = {
  Activity: ResolverTypeWrapper<ActivityParent>;
  ActivityPage: ResolverTypeWrapper<Omit<ActivityPage, 'items'> & { items: Array<ResolversTypes['Activity']> }>;
  ActivityType: ActivityType;
  AuthPayload: ResolverTypeWrapper<Omit<AuthPayload, 'user'> & { user: ResolversTypes['User'] }>;
  Boolean: ResolverTypeWrapper<Scalars['Boolean']['output']>;
  CastMember: ResolverTypeWrapper<CastMember>;
  CreateReviewInput: CreateReviewInput;
  CrewMember: ResolverTypeWrapper<CrewMember>;
  Float: ResolverTypeWrapper<Scalars['Float']['output']>;
  FriendRecommendation: ResolverTypeWrapper<FriendRecommendationParent>;
  Friendship: ResolverTypeWrapper<FriendshipParent>;
  GeneralMovieInput: GeneralMovieInput;
  Genre: ResolverTypeWrapper<Genre>;
  HomeMovieList: HomeMovieList;
  ID: ResolverTypeWrapper<Scalars['ID']['output']>;
  Int: ResolverTypeWrapper<Scalars['Int']['output']>;
  Locale: Locale;
  Movie: ResolverTypeWrapper<MovieParent>;
  MovieCredits: ResolverTypeWrapper<MovieCredits>;
  MovieListCriteria: ResolverTypeWrapper<MovieListCriteria>;
  MovieListCriterion: ResolverTypeWrapper<MovieListCriterion>;
  MovieListFilter: MovieListFilter;
  MovieListKind: MovieListKind;
  MovieListPage: ResolverTypeWrapper<MovieListPageParent>;
  MovieListSort: MovieListSort;
  MoviePage: ResolverTypeWrapper<Omit<MoviePage, 'movies'> & { movies: Array<ResolversTypes['Movie']> }>;
  MovieSearchPage: ResolverTypeWrapper<MovieSearchPage>;
  MovieSearchResult: ResolverTypeWrapper<MovieSearchResult>;
  MovieStreaming: ResolverTypeWrapper<MovieStreaming>;
  MovieSummary: ResolverTypeWrapper<MovieSummary>;
  MoviesToBeWatchedPayload: ResolverTypeWrapper<Omit<MoviesToBeWatchedPayload, 'movies'> & { movies: Array<ResolversTypes['Movie']> }>;
  Mutation: ResolverTypeWrapper<Record<PropertyKey, never>>;
  Query: ResolverTypeWrapper<Record<PropertyKey, never>>;
  RankedMovie: ResolverTypeWrapper<RankedMovieParent>;
  RecommendMovieInput: RecommendMovieInput;
  RegisterInput: RegisterInput;
  RequestPasswordResetInput: RequestPasswordResetInput;
  ResetPasswordInput: ResetPasswordInput;
  Review: ResolverTypeWrapper<ReviewParent>;
  ReviewPage: ResolverTypeWrapper<Omit<ReviewPage, 'items'> & { items: Array<ResolversTypes['Review']> }>;
  StreamingProvider: ResolverTypeWrapper<StreamingProvider>;
  String: ResolverTypeWrapper<Scalars['String']['output']>;
  TotalEvaluatedMoviesByUserPayload: ResolverTypeWrapper<TotalEvaluatedMoviesByUserPayload>;
  User: ResolverTypeWrapper<UserParent>;
  UserMovieList: UserMovieList;
  UserMoviePayload: ResolverTypeWrapper<UserMoviePayload>;
  UserPage: ResolverTypeWrapper<Omit<UserPage, 'items'> & { items: Array<ResolversTypes['User']> }>;
  WatchedMoviesPayload: ResolverTypeWrapper<Omit<WatchedMoviesPayload, 'movies'> & { movies: Array<ResolversTypes['Movie']> }>;
};

/** Mapping between all available schema types and the resolvers parents */
export type ResolversParentTypes = {
  Activity: ActivityParent;
  ActivityPage: Omit<ActivityPage, 'items'> & { items: Array<ResolversParentTypes['Activity']> };
  AuthPayload: Omit<AuthPayload, 'user'> & { user: ResolversParentTypes['User'] };
  Boolean: Scalars['Boolean']['output'];
  CastMember: CastMember;
  CreateReviewInput: CreateReviewInput;
  CrewMember: CrewMember;
  Float: Scalars['Float']['output'];
  FriendRecommendation: FriendRecommendationParent;
  Friendship: FriendshipParent;
  GeneralMovieInput: GeneralMovieInput;
  Genre: Genre;
  ID: Scalars['ID']['output'];
  Int: Scalars['Int']['output'];
  Movie: MovieParent;
  MovieCredits: MovieCredits;
  MovieListCriteria: MovieListCriteria;
  MovieListCriterion: MovieListCriterion;
  MovieListFilter: MovieListFilter;
  MovieListPage: MovieListPageParent;
  MoviePage: Omit<MoviePage, 'movies'> & { movies: Array<ResolversParentTypes['Movie']> };
  MovieSearchPage: MovieSearchPage;
  MovieSearchResult: MovieSearchResult;
  MovieStreaming: MovieStreaming;
  MovieSummary: MovieSummary;
  MoviesToBeWatchedPayload: Omit<MoviesToBeWatchedPayload, 'movies'> & { movies: Array<ResolversParentTypes['Movie']> };
  Mutation: Record<PropertyKey, never>;
  Query: Record<PropertyKey, never>;
  RankedMovie: RankedMovieParent;
  RecommendMovieInput: RecommendMovieInput;
  RegisterInput: RegisterInput;
  RequestPasswordResetInput: RequestPasswordResetInput;
  ResetPasswordInput: ResetPasswordInput;
  Review: ReviewParent;
  ReviewPage: Omit<ReviewPage, 'items'> & { items: Array<ResolversParentTypes['Review']> };
  StreamingProvider: StreamingProvider;
  String: Scalars['String']['output'];
  TotalEvaluatedMoviesByUserPayload: TotalEvaluatedMoviesByUserPayload;
  User: UserParent;
  UserMoviePayload: UserMoviePayload;
  UserPage: Omit<UserPage, 'items'> & { items: Array<ResolversParentTypes['User']> };
  WatchedMoviesPayload: Omit<WatchedMoviesPayload, 'movies'> & { movies: Array<ResolversParentTypes['Movie']> };
};

export type ActivityResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['Activity'] = ResolversParentTypes['Activity']> = {
  created_at?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  liked?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  movie?: Resolver<Maybe<ResolversTypes['Movie']>, ParentType, ContextType>;
  rating?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  target_user?: Resolver<Maybe<ResolversTypes['User']>, ParentType, ContextType>;
  type?: Resolver<ResolversTypes['ActivityType'], ParentType, ContextType>;
};

export type ActivityPageResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['ActivityPage'] = ResolversParentTypes['ActivityPage']> = {
  has_more?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['Activity']>, ParentType, ContextType>;
};

export type AuthPayloadResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['AuthPayload'] = ResolversParentTypes['AuthPayload']> = {
  user?: Resolver<ResolversTypes['User'], ParentType, ContextType>;
};

export type CastMemberResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['CastMember'] = ResolversParentTypes['CastMember']> = {
  character?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  profile_path?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type CrewMemberResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['CrewMember'] = ResolversParentTypes['CrewMember']> = {
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
};

export type FriendRecommendationResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['FriendRecommendation'] = ResolversParentTypes['FriendRecommendation']> = {
  created_at?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  reason?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  recommendedUser?: Resolver<ResolversTypes['User'], ParentType, ContextType>;
  recommended_user_id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  score?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  updated_at?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  user?: Resolver<ResolversTypes['User'], ParentType, ContextType>;
  user_id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
};

export type FriendshipResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['Friendship'] = ResolversParentTypes['Friendship']> = {
  created_at?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  friend?: Resolver<ResolversTypes['User'], ParentType, ContextType>;
  friend_id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  status?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  updated_at?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  user?: Resolver<ResolversTypes['User'], ParentType, ContextType>;
  user_id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
};

export type GenreResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['Genre'] = ResolversParentTypes['Genre']> = {
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
};

export type MovieResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['Movie'] = ResolversParentTypes['Movie']> = {
  backdrop_path?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  created_at?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  credits?: Resolver<Maybe<ResolversTypes['MovieCredits']>, ParentType, ContextType>;
  genres?: Resolver<Array<ResolversTypes['Genre']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  locale?: Resolver<ResolversTypes['Locale'], ParentType, ContextType>;
  movie_id_from_api?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  origin_country?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  original_language?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  original_title?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  overview?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  poster?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  poster_path?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  release_date?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  runtime?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  streaming_br?: Resolver<Maybe<ResolversTypes['MovieStreaming']>, ParentType, ContextType>;
  tagline?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  title?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  translation_fallback?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  updated_at?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  vote_average?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  vote_count?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
};

export type MovieCreditsResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['MovieCredits'] = ResolversParentTypes['MovieCredits']> = {
  cast?: Resolver<Array<ResolversTypes['CastMember']>, ParentType, ContextType>;
  directors?: Resolver<Array<ResolversTypes['CrewMember']>, ParentType, ContextType>;
};

export type MovieListCriteriaResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['MovieListCriteria'] = ResolversParentTypes['MovieListCriteria']> = {
  cast?: Resolver<Maybe<ResolversTypes['MovieListCriterion']>, ParentType, ContextType>;
  country?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  crew?: Resolver<Maybe<ResolversTypes['MovieListCriterion']>, ParentType, ContextType>;
  genre?: Resolver<Maybe<ResolversTypes['MovieListCriterion']>, ParentType, ContextType>;
  list?: Resolver<Maybe<ResolversTypes['MovieListKind']>, ParentType, ContextType>;
  provider?: Resolver<Maybe<ResolversTypes['MovieListCriterion']>, ParentType, ContextType>;
  sort?: Resolver<Maybe<ResolversTypes['MovieListSort']>, ParentType, ContextType>;
  year?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
};

export type MovieListCriterionResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['MovieListCriterion'] = ResolversParentTypes['MovieListCriterion']> = {
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type MovieListPageResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['MovieListPage'] = ResolversParentTypes['MovieListPage']> = {
  criteria?: Resolver<ResolversTypes['MovieListCriteria'], ParentType, ContextType>;
  page?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  results?: Resolver<Array<ResolversTypes['MovieSummary']>, ParentType, ContextType>;
  total_pages?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type MoviePageResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['MoviePage'] = ResolversParentTypes['MoviePage']> = {
  has_more?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  movies?: Resolver<Array<ResolversTypes['Movie']>, ParentType, ContextType>;
  total?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type MovieSearchPageResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['MovieSearchPage'] = ResolversParentTypes['MovieSearchPage']> = {
  page?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  results?: Resolver<Array<ResolversTypes['MovieSearchResult']>, ParentType, ContextType>;
  total_pages?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type MovieSearchResultResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['MovieSearchResult'] = ResolversParentTypes['MovieSearchResult']> = {
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  original_title?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  poster_path?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  release_date?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  title?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  vote_average?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
};

export type MovieStreamingResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['MovieStreaming'] = ResolversParentTypes['MovieStreaming']> = {
  link?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  providers?: Resolver<Array<ResolversTypes['StreamingProvider']>, ParentType, ContextType>;
};

export type MovieSummaryResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['MovieSummary'] = ResolversParentTypes['MovieSummary']> = {
  genres?: Resolver<Array<ResolversTypes['Genre']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  original_title?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  overview?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  poster_path?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  release_date?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  title?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  vote_average?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
};

export type MoviesToBeWatchedPayloadResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['MoviesToBeWatchedPayload'] = ResolversParentTypes['MoviesToBeWatchedPayload']> = {
  movies?: Resolver<Array<ResolversTypes['Movie']>, ParentType, ContextType>;
  total?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type MutationResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['Mutation'] = ResolversParentTypes['Mutation']> = {
  addMovieToRanking?: Resolver<Array<ResolversTypes['RankedMovie']>, ParentType, ContextType, RequireFields<MutationAddMovieToRankingArgs, 'input'>>;
  createReview?: Resolver<ResolversTypes['Review'], ParentType, ContextType, RequireFields<MutationCreateReviewArgs, 'input'>>;
  createUser?: Resolver<ResolversTypes['User'], ParentType, ContextType, RequireFields<MutationCreateUserArgs, 'input'>>;
  followUser?: Resolver<ResolversTypes['User'], ParentType, ContextType, RequireFields<MutationFollowUserArgs, 'user_id'>>;
  likeRecommendation?: Resolver<ResolversTypes['Activity'], ParentType, ContextType, RequireFields<MutationLikeRecommendationArgs, 'activity_id'>>;
  likeReview?: Resolver<ResolversTypes['Review'], ParentType, ContextType, RequireFields<MutationLikeReviewArgs, 'review_id'>>;
  login?: Resolver<ResolversTypes['AuthPayload'], ParentType, ContextType, RequireFields<MutationLoginArgs, 'email' | 'password'>>;
  logout?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  markMovieAsFavorite?: Resolver<ResolversTypes['UserMoviePayload'], ParentType, ContextType, RequireFields<MutationMarkMovieAsFavoriteArgs, 'input'>>;
  markMovieAsMovieToBeWatched?: Resolver<ResolversTypes['UserMoviePayload'], ParentType, ContextType, RequireFields<MutationMarkMovieAsMovieToBeWatchedArgs, 'input'>>;
  markMovieAsWatched?: Resolver<ResolversTypes['UserMoviePayload'], ParentType, ContextType, RequireFields<MutationMarkMovieAsWatchedArgs, 'input'>>;
  recommendMovieToFriend?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationRecommendMovieToFriendArgs, 'input'>>;
  refreshToken?: Resolver<ResolversTypes['AuthPayload'], ParentType, ContextType>;
  removeMovieFromRanking?: Resolver<Array<ResolversTypes['RankedMovie']>, ParentType, ContextType, RequireFields<MutationRemoveMovieFromRankingArgs, 'input'>>;
  reorderMovieRanking?: Resolver<Array<ResolversTypes['RankedMovie']>, ParentType, ContextType, RequireFields<MutationReorderMovieRankingArgs, 'movie_ids'>>;
  requestPasswordReset?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationRequestPasswordResetArgs, 'input'>>;
  resetPassword?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationResetPasswordArgs, 'input'>>;
  unfollowUser?: Resolver<ResolversTypes['User'], ParentType, ContextType, RequireFields<MutationUnfollowUserArgs, 'user_id'>>;
  unlikeRecommendation?: Resolver<ResolversTypes['Activity'], ParentType, ContextType, RequireFields<MutationUnlikeRecommendationArgs, 'activity_id'>>;
  unlikeReview?: Resolver<ResolversTypes['Review'], ParentType, ContextType, RequireFields<MutationUnlikeReviewArgs, 'review_id'>>;
  unmarkMovieAsFavorite?: Resolver<ResolversTypes['UserMoviePayload'], ParentType, ContextType, RequireFields<MutationUnmarkMovieAsFavoriteArgs, 'input'>>;
  unmarkMovieAsMovieToBeWatched?: Resolver<ResolversTypes['UserMoviePayload'], ParentType, ContextType, RequireFields<MutationUnmarkMovieAsMovieToBeWatchedArgs, 'input'>>;
  unmarkMovieAsWatched?: Resolver<ResolversTypes['UserMoviePayload'], ParentType, ContextType, RequireFields<MutationUnmarkMovieAsWatchedArgs, 'input'>>;
  updateMyLocale?: Resolver<ResolversTypes['User'], ParentType, ContextType, RequireFields<MutationUpdateMyLocaleArgs, 'locale'>>;
};

export type QueryResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['Query'] = ResolversParentTypes['Query']> = {
  TotalEvaluatedMoviesByUser?: Resolver<Maybe<ResolversTypes['TotalEvaluatedMoviesByUserPayload']>, ParentType, ContextType, RequireFields<QueryTotalEvaluatedMoviesByUserArgs, 'user_id'>>;
  checkUserAddedMovieToList?: Resolver<Maybe<ResolversTypes['Boolean']>, ParentType, ContextType, RequireFields<QueryCheckUserAddedMovieToListArgs, 'movie_id' | 'user_id'>>;
  checkUserFavoritedMovie?: Resolver<Maybe<ResolversTypes['Boolean']>, ParentType, ContextType, RequireFields<QueryCheckUserFavoritedMovieArgs, 'movie_id' | 'user_id'>>;
  checkUserWatchedMovie?: Resolver<Maybe<ResolversTypes['Boolean']>, ParentType, ContextType, RequireFields<QueryCheckUserWatchedMovieArgs, 'movie_id' | 'user_id'>>;
  checkUsernameAvailability?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<QueryCheckUsernameAvailabilityArgs, 'username'>>;
  favoriteMoviesByUser?: Resolver<ResolversTypes['MoviePage'], ParentType, ContextType, RequireFields<QueryFavoriteMoviesByUserArgs, 'user_id'>>;
  followingByUser?: Resolver<ResolversTypes['UserPage'], ParentType, ContextType, RequireFields<QueryFollowingByUserArgs, 'user_id'>>;
  getAllMoviesToBeWatched?: Resolver<ResolversTypes['MoviesToBeWatchedPayload'], ParentType, ContextType, RequireFields<QueryGetAllMoviesToBeWatchedArgs, 'user_id'>>;
  homeMovies?: Resolver<Array<ResolversTypes['MovieSummary']>, ParentType, ContextType, RequireFields<QueryHomeMoviesArgs, 'list'>>;
  me?: Resolver<Maybe<ResolversTypes['User']>, ParentType, ContextType>;
  movie?: Resolver<ResolversTypes['Movie'], ParentType, ContextType, RequireFields<QueryMovieArgs, 'id'>>;
  movieGenres?: Resolver<Array<ResolversTypes['Genre']>, ParentType, ContextType>;
  movieList?: Resolver<ResolversTypes['MovieListPage'], ParentType, ContextType, RequireFields<QueryMovieListArgs, 'filter'>>;
  movieRankingByUser?: Resolver<Array<ResolversTypes['RankedMovie']>, ParentType, ContextType, RequireFields<QueryMovieRankingByUserArgs, 'user_id'>>;
  myReview?: Resolver<Maybe<ResolversTypes['Review']>, ParentType, ContextType, RequireFields<QueryMyReviewArgs, 'movie_id'>>;
  quickTip?: Resolver<ResolversTypes['MovieSearchPage'], ParentType, ContextType, RequireFields<QueryQuickTipArgs, 'genre_id' | 'provider_id'>>;
  ratedMoviesByUser?: Resolver<ResolversTypes['ReviewPage'], ParentType, ContextType, RequireFields<QueryRatedMoviesByUserArgs, 'user_id'>>;
  relatedMovies?: Resolver<Array<ResolversTypes['MovieSearchResult']>, ParentType, ContextType, RequireFields<QueryRelatedMoviesArgs, 'movie_id'>>;
  reviewsByUser?: Resolver<ResolversTypes['ReviewPage'], ParentType, ContextType, RequireFields<QueryReviewsByUserArgs, 'user_id'>>;
  searchMovies?: Resolver<ResolversTypes['MovieSearchPage'], ParentType, ContextType, RequireFields<QuerySearchMoviesArgs, 'query'>>;
  searchMyFriends?: Resolver<ResolversTypes['UserPage'], ParentType, ContextType, RequireFields<QuerySearchMyFriendsArgs, 'query'>>;
  searchUsers?: Resolver<ResolversTypes['UserPage'], ParentType, ContextType, RequireFields<QuerySearchUsersArgs, 'query'>>;
  userActivity?: Resolver<ResolversTypes['ActivityPage'], ParentType, ContextType, RequireFields<QueryUserActivityArgs, 'user_id'>>;
  userByUsername?: Resolver<Maybe<ResolversTypes['User']>, ParentType, ContextType, RequireFields<QueryUserByUsernameArgs, 'username'>>;
  userMovieList?: Resolver<ResolversTypes['MoviePage'], ParentType, ContextType, RequireFields<QueryUserMovieListArgs, 'list' | 'user_id'>>;
  watchedMoviesByUser?: Resolver<ResolversTypes['WatchedMoviesPayload'], ParentType, ContextType, RequireFields<QueryWatchedMoviesByUserArgs, 'user_id'>>;
};

export type RankedMovieResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['RankedMovie'] = ResolversParentTypes['RankedMovie']> = {
  movie?: Resolver<ResolversTypes['Movie'], ParentType, ContextType>;
  position?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  rating?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
};

export type ReviewResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['Review'] = ResolversParentTypes['Review']> = {
  created_at?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  liked_by_viewer?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  likes_count?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  movie?: Resolver<ResolversTypes['Movie'], ParentType, ContextType>;
  movie_id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  rating?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  review?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  updated_at?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  user_id?: Resolver<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
};

export type ReviewPageResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['ReviewPage'] = ResolversParentTypes['ReviewPage']> = {
  has_more?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['Review']>, ParentType, ContextType>;
  total?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type StreamingProviderResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['StreamingProvider'] = ResolversParentTypes['StreamingProvider']> = {
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  logo_path?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
};

export type TotalEvaluatedMoviesByUserPayloadResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['TotalEvaluatedMoviesByUserPayload'] = ResolversParentTypes['TotalEvaluatedMoviesByUserPayload']> = {
  total?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  user_id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
};

export type UserResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['User'] = ResolversParentTypes['User']> = {
  created_at?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  email?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  followed_by_viewer?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  followers_count?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  following_count?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  friendRequestsReceived?: Resolver<Array<ResolversTypes['Friendship']>, ParentType, ContextType>;
  friendRequestsSent?: Resolver<Array<ResolversTypes['Friendship']>, ParentType, ContextType>;
  friends?: Resolver<Array<ResolversTypes['User']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  locale?: Resolver<Maybe<ResolversTypes['Locale']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  recommendations?: Resolver<Array<ResolversTypes['FriendRecommendation']>, ParentType, ContextType>;
  updated_at?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  username?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
};

export type UserMoviePayloadResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['UserMoviePayload'] = ResolversParentTypes['UserMoviePayload']> = {
  movie_id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  user_id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
};

export type UserPageResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['UserPage'] = ResolversParentTypes['UserPage']> = {
  has_more?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['User']>, ParentType, ContextType>;
  total?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type WatchedMoviesPayloadResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['WatchedMoviesPayload'] = ResolversParentTypes['WatchedMoviesPayload']> = {
  movies?: Resolver<Array<ResolversTypes['Movie']>, ParentType, ContextType>;
  total?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type Resolvers<ContextType = GraphQLContext> = {
  Activity?: ActivityResolvers<ContextType>;
  ActivityPage?: ActivityPageResolvers<ContextType>;
  AuthPayload?: AuthPayloadResolvers<ContextType>;
  CastMember?: CastMemberResolvers<ContextType>;
  CrewMember?: CrewMemberResolvers<ContextType>;
  FriendRecommendation?: FriendRecommendationResolvers<ContextType>;
  Friendship?: FriendshipResolvers<ContextType>;
  Genre?: GenreResolvers<ContextType>;
  Movie?: MovieResolvers<ContextType>;
  MovieCredits?: MovieCreditsResolvers<ContextType>;
  MovieListCriteria?: MovieListCriteriaResolvers<ContextType>;
  MovieListCriterion?: MovieListCriterionResolvers<ContextType>;
  MovieListPage?: MovieListPageResolvers<ContextType>;
  MoviePage?: MoviePageResolvers<ContextType>;
  MovieSearchPage?: MovieSearchPageResolvers<ContextType>;
  MovieSearchResult?: MovieSearchResultResolvers<ContextType>;
  MovieStreaming?: MovieStreamingResolvers<ContextType>;
  MovieSummary?: MovieSummaryResolvers<ContextType>;
  MoviesToBeWatchedPayload?: MoviesToBeWatchedPayloadResolvers<ContextType>;
  Mutation?: MutationResolvers<ContextType>;
  Query?: QueryResolvers<ContextType>;
  RankedMovie?: RankedMovieResolvers<ContextType>;
  Review?: ReviewResolvers<ContextType>;
  ReviewPage?: ReviewPageResolvers<ContextType>;
  StreamingProvider?: StreamingProviderResolvers<ContextType>;
  TotalEvaluatedMoviesByUserPayload?: TotalEvaluatedMoviesByUserPayloadResolvers<ContextType>;
  User?: UserResolvers<ContextType>;
  UserMoviePayload?: UserMoviePayloadResolvers<ContextType>;
  UserPage?: UserPageResolvers<ContextType>;
  WatchedMoviesPayload?: WatchedMoviesPayloadResolvers<ContextType>;
};


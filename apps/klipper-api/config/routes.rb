Rails.application.routes.draw do
  namespace :api, defaults: { format: :json } do
    namespace :v1 do
      get  "health",          to: "health#index"
      post "auth/sign_up",    to: "auth#sign_up"
      post "auth/sign_in",    to: "auth#sign_in"
      post "auth/refresh",    to: "auth#refresh"

      post  "password_resets",        to: "password_resets#create"
      patch "password_resets",        to: "password_resets#update"
      # Token no caminho aparece no log: rota só para a transição (critério de remoção no ROADMAP).
      patch "password_resets/:token", to: "password_resets#update"

      resources :accounts,      only: %i[index show create update destroy] do
        member { get "balance-history", action: :balance_history }
      end
      resources :categories,    only: %i[index show create update destroy]
      resources :members,       only: %i[index show create update destroy]
      resources :transactions,  only: %i[index show create update destroy] do
        collection { post :assign_account }
        member { post :restore }
      end
      resources :transfers, only: %i[create update]
      resources :investments,   only: %i[index show create update destroy] do
        collection { get :portfolio }
      end
      resources :budgets,       only: %i[index show create update destroy] do
        collection { get :summary }
      end

      resources :quotes,      only: [ :index ]
      resources :audit_logs,  only: [ :index ]
      resources :imports,     only: [ :create ] do
        collection do
          post :preview
          post :csv_preview
          post :confirm
        end
      end

      namespace :reports do
        get :monthly
        get :monthly_series
        get :data_health
        get :net_worth
        get :net_worth_history
        get :natureza_split
        get :reimbursement_coverage
        get :debt_ranking
      end

      resource :users, only: [] do
        get   :me,       on: :collection
        get   "me/export", to: "users#export"
        patch :me,       on: :collection, action: :update
        delete "me",    to: "users#destroy"
        post  :password, on: :collection
        post  :logout,   on: :collection
      end
    end
  end
end

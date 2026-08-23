export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "12.2.12 (cd3cf9e)"
  }
  public: {
    Tables: {
      agent_memory: {
        Row: {
          attempt: number
          duration_ms: number | null
          error_message: string | null
          id: string
          items_fetched: number
          items_persisted: number
          learned_at: string
          llm_completion_tokens: number | null
          llm_prompt_tokens: number | null
          llm_provider: string | null
          result_kind: string
          selector: string | null
          selector_history: Json
          source_id: string
        }
        Insert: {
          attempt?: number
          duration_ms?: number | null
          error_message?: string | null
          id?: string
          items_fetched?: number
          items_persisted?: number
          learned_at?: string
          llm_completion_tokens?: number | null
          llm_prompt_tokens?: number | null
          llm_provider?: string | null
          result_kind: string
          selector?: string | null
          selector_history?: Json
          source_id: string
        }
        Update: {
          attempt?: number
          duration_ms?: number | null
          error_message?: string | null
          id?: string
          items_fetched?: number
          items_persisted?: number
          learned_at?: string
          llm_completion_tokens?: number | null
          llm_prompt_tokens?: number | null
          llm_provider?: string | null
          result_kind?: string
          selector?: string | null
          selector_history?: Json
          source_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_memory_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "data_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_runs: {
        Row: {
          duration_ms: number | null
          error: string | null
          finished_at: string | null
          id: string
          items_deduped: number
          items_fetched: number
          items_persisted: number
          items_truncated: number
          llm_provider: string | null
          source_id: string | null
          started_at: string
          status: string
        }
        Insert: {
          duration_ms?: number | null
          error?: string | null
          finished_at?: string | null
          id?: string
          items_deduped?: number
          items_fetched?: number
          items_persisted?: number
          items_truncated?: number
          llm_provider?: string | null
          source_id?: string | null
          started_at?: string
          status?: string
        }
        Update: {
          duration_ms?: number | null
          error?: string | null
          finished_at?: string | null
          id?: string
          items_deduped?: number
          items_fetched?: number
          items_persisted?: number
          items_truncated?: number
          llm_provider?: string | null
          source_id?: string | null
          started_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_runs_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "data_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_models: {
        Row: {
          api_key: string
          base_url: string | null
          created_at: string
          created_by: string | null
          enabled: boolean
          id: string
          is_default: boolean
          label: string
          last_error: string | null
          last_used_at: string | null
          max_tokens: number
          model_name: string
          provider: string
          temperature: number
          updated_at: string
        }
        Insert: {
          api_key: string
          base_url?: string | null
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          id?: string
          is_default?: boolean
          label: string
          last_error?: string | null
          last_used_at?: string | null
          max_tokens?: number
          model_name: string
          provider: string
          temperature?: number
          updated_at?: string
        }
        Update: {
          api_key?: string
          base_url?: string | null
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          id?: string
          is_default?: boolean
          label?: string
          last_error?: string | null
          last_used_at?: string | null
          max_tokens?: number
          model_name?: string
          provider?: string
          temperature?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_models_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor: string | null
          actor_id: string | null
          at: string
          created_at: string | null
          id: string
          payload: Json | null
          target_id: string | null
          target_table: string | null
          target_type: string | null
          target_uuid: string | null
        }
        Insert: {
          action: string
          actor?: string | null
          actor_id?: string | null
          at?: string
          created_at?: string | null
          id?: string
          payload?: Json | null
          target_id?: string | null
          target_table?: string | null
          target_type?: string | null
          target_uuid?: string | null
        }
        Update: {
          action?: string
          actor?: string | null
          actor_id?: string | null
          at?: string
          created_at?: string | null
          id?: string
          payload?: Json | null
          target_id?: string | null
          target_table?: string | null
          target_type?: string | null
          target_uuid?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_fkey"
            columns: ["actor"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_history: {
        Row: {
          content: string
          created_at: string
          id: string
          latency_ms: number | null
          model: string | null
          role: string
          thread_id: string
          tool_calls: Json
          urls: string[]
          user_agent: string | null
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          latency_ms?: number | null
          model?: string | null
          role: string
          thread_id: string
          tool_calls?: Json
          urls?: string[]
          user_agent?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          latency_ms?: number | null
          model?: string | null
          role?: string
          thread_id?: string
          tool_calls?: Json
          urls?: string[]
          user_agent?: string | null
        }
        Relationships: []
      }
      communities: {
        Row: {
          address: string | null
          ai_extracted: boolean | null
          capacity: number | null
          city: string | null
          created_at: string
          description: string | null
          established: string | null
          id: string
          image: string | null
          name: string
          og_image: string | null
          price: string | null
          province: string | null
          published_at: string | null
          source: string | null
          source_post_id: string | null
          summary: string | null
          tags: string[] | null
          tenants: number | null
          updated_at: string
          verified: boolean | null
        }
        Insert: {
          address?: string | null
          ai_extracted?: boolean | null
          capacity?: number | null
          city?: string | null
          created_at?: string
          description?: string | null
          established?: string | null
          id: string
          image?: string | null
          name: string
          og_image?: string | null
          price?: string | null
          province?: string | null
          published_at?: string | null
          source?: string | null
          source_post_id?: string | null
          summary?: string | null
          tags?: string[] | null
          tenants?: number | null
          updated_at?: string
          verified?: boolean | null
        }
        Update: {
          address?: string | null
          ai_extracted?: boolean | null
          capacity?: number | null
          city?: string | null
          created_at?: string
          description?: string | null
          established?: string | null
          id?: string
          image?: string | null
          name?: string
          og_image?: string | null
          price?: string | null
          province?: string | null
          published_at?: string | null
          source?: string | null
          source_post_id?: string | null
          summary?: string | null
          tags?: string[] | null
          tenants?: number | null
          updated_at?: string
          verified?: boolean | null
        }
        Relationships: []
      }
      community_faqs: {
        Row: {
          answer: string
          community_id: string
          id: string
          question: string
          sort_order: number
        }
        Insert: {
          answer: string
          community_id: string
          id?: string
          question: string
          sort_order?: number
        }
        Update: {
          answer?: string
          community_id?: string
          id?: string
          question?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "community_faqs_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      data_sources: {
        Row: {
          config: Json
          created_at: string
          created_by: string | null
          enabled: boolean
          id: string
          kind: string
          last_error: string | null
          last_run_at: string | null
          last_run_items: number | null
          last_run_status: string | null
          name: string
          target_type: string
          updated_at: string
        }
        Insert: {
          config?: Json
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          id?: string
          kind: string
          last_error?: string | null
          last_run_at?: string | null
          last_run_items?: number | null
          last_run_status?: string | null
          name: string
          target_type?: string
          updated_at?: string
        }
        Update: {
          config?: Json
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          id?: string
          kind?: string
          last_error?: string | null
          last_run_at?: string | null
          last_run_items?: number | null
          last_run_status?: string | null
          name?: string
          target_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "data_sources_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          ai_extracted: boolean
          city: string
          country: string
          created_at: string
          date: string
          description: string
          end_date: string | null
          id: string
          name: string
          og_image: string | null
          organizer: string | null
          published_at: string
          source: string
          source_post_id: string | null
          summary: string | null
          tags: string[]
          type: string
          url: string | null
        }
        Insert: {
          ai_extracted?: boolean
          city: string
          country?: string
          created_at?: string
          date: string
          description?: string
          end_date?: string | null
          id?: string
          name: string
          og_image?: string | null
          organizer?: string | null
          published_at?: string
          source?: string
          source_post_id?: string | null
          summary?: string | null
          tags?: string[]
          type?: string
          url?: string | null
        }
        Update: {
          ai_extracted?: boolean
          city?: string
          country?: string
          created_at?: string
          date?: string
          description?: string
          end_date?: string | null
          id?: string
          name?: string
          og_image?: string | null
          organizer?: string | null
          published_at?: string
          source?: string
          source_post_id?: string | null
          summary?: string | null
          tags?: string[]
          type?: string
          url?: string | null
        }
        Relationships: []
      }
      extracted_assets: {
        Row: {
          asset_type: string
          extracted_at: string
          height: number | null
          id: string
          item_id: string
          mime: string | null
          sha256: string | null
          text: string | null
          url: string
          width: number | null
        }
        Insert: {
          asset_type: string
          extracted_at?: string
          height?: number | null
          id?: string
          item_id: string
          mime?: string | null
          sha256?: string | null
          text?: string | null
          url: string
          width?: number | null
        }
        Update: {
          asset_type?: string
          extracted_at?: string
          height?: number | null
          id?: string
          item_id?: string
          mime?: string | null
          sha256?: string | null
          text?: string | null
          url?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "extracted_assets_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "extracted_items"
            referencedColumns: ["id"]
          },
        ]
      }
      extracted_items: {
        Row: {
          ai_model: string | null
          ai_provider: string | null
          author: string | null
          bucket: string | null
          created_at: string
          curator_decision: string | null
          curator_reason: string | null
          curator_tags: string[] | null
          dedup_match_id: string | null
          dedup_similarity: number | null
          excerpt: string | null
          id: string
          image: string | null
          normalized: Json | null
          normalized_json: Json | null
          published_at: string | null
          quality_score: number | null
          raw_json: Json | null
          raw_text: string | null
          run_id: string | null
          source_id: string
          status: string
          summary: string | null
          target_type: string
          title: string
          truncated: boolean
          url: string
          url_hash: string
        }
        Insert: {
          ai_model?: string | null
          ai_provider?: string | null
          author?: string | null
          bucket?: string | null
          created_at?: string
          curator_decision?: string | null
          curator_reason?: string | null
          curator_tags?: string[] | null
          dedup_match_id?: string | null
          dedup_similarity?: number | null
          excerpt?: string | null
          id?: string
          image?: string | null
          normalized?: Json | null
          normalized_json?: Json | null
          published_at?: string | null
          quality_score?: number | null
          raw_json?: Json | null
          raw_text?: string | null
          run_id?: string | null
          source_id: string
          status?: string
          summary?: string | null
          target_type: string
          title: string
          truncated?: boolean
          url: string
          url_hash: string
        }
        Update: {
          ai_model?: string | null
          ai_provider?: string | null
          author?: string | null
          bucket?: string | null
          created_at?: string
          curator_decision?: string | null
          curator_reason?: string | null
          curator_tags?: string[] | null
          dedup_match_id?: string | null
          dedup_similarity?: number | null
          excerpt?: string | null
          id?: string
          image?: string | null
          normalized?: Json | null
          normalized_json?: Json | null
          published_at?: string | null
          quality_score?: number | null
          raw_json?: Json | null
          raw_text?: string | null
          run_id?: string | null
          source_id?: string
          status?: string
          summary?: string | null
          target_type?: string
          title?: string
          truncated?: boolean
          url?: string
          url_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "extracted_items_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "agent_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extracted_items_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "data_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      news: {
        Row: {
          ai_extracted: boolean
          category: string | null
          content: string | null
          created_at: string
          date: string | null
          id: string
          image: string | null
          og_image: string | null
          published_at: string
          source: string | null
          source_post_id: string | null
          summary: string
          title: string
          updated_at: string | null
        }
        Insert: {
          ai_extracted?: boolean
          category?: string | null
          content?: string | null
          created_at?: string
          date?: string | null
          id: string
          image?: string | null
          og_image?: string | null
          published_at?: string
          source?: string | null
          source_post_id?: string | null
          summary?: string
          title: string
          updated_at?: string | null
        }
        Update: {
          ai_extracted?: boolean
          category?: string | null
          content?: string | null
          created_at?: string
          date?: string | null
          id?: string
          image?: string | null
          og_image?: string | null
          published_at?: string
          source?: string | null
          source_post_id?: string | null
          summary?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      opc_content_embeddings: {
        Row: {
          created_at: string
          embedding: string
          id: string
          item_id: string
          metadata: Json
          source_url: string | null
          text: string
        }
        Insert: {
          created_at?: string
          embedding: string
          id?: string
          item_id: string
          metadata?: Json
          source_url?: string | null
          text: string
        }
        Update: {
          created_at?: string
          embedding?: string
          id?: string
          item_id?: string
          metadata?: Json
          source_url?: string | null
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "opc_content_embeddings_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "extracted_items"
            referencedColumns: ["id"]
          },
        ]
      }
      opcquan_crawl_state: {
        Row: {
          items_crawled: number
          last_crawled_at: string
          last_seen_id: string | null
          meta: Json
          source_key: string
        }
        Insert: {
          items_crawled?: number
          last_crawled_at?: string
          last_seen_id?: string | null
          meta?: Json
          source_key: string
        }
        Update: {
          items_crawled?: number
          last_crawled_at?: string
          last_seen_id?: string | null
          meta?: Json
          source_key?: string
        }
        Relationships: []
      }
      product_likes: {
        Row: {
          created_at: string
          fingerprint: string
          id: string
          product_id: string
        }
        Insert: {
          created_at?: string
          fingerprint: string
          id?: string
          product_id: string
        }
        Update: {
          created_at?: string
          fingerprint?: string
          id?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_likes_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          ai_extracted: boolean
          author: string
          category: string | null
          created_at: string
          description: string
          founder_id: string | null
          id: string
          image: string | null
          likes: number
          name: string
          og_image: string | null
          published_at: string
          slug: string | null
          source: string
          source_post_id: string | null
          updated_at: string
        }
        Insert: {
          ai_extracted?: boolean
          author: string
          category?: string | null
          created_at?: string
          description?: string
          founder_id?: string | null
          id: string
          image?: string | null
          likes?: number
          name: string
          og_image?: string | null
          published_at?: string
          slug?: string | null
          source?: string
          source_post_id?: string | null
          updated_at?: string
        }
        Update: {
          ai_extracted?: boolean
          author?: string
          category?: string | null
          created_at?: string
          description?: string
          founder_id?: string | null
          id?: string
          image?: string | null
          likes?: number
          name?: string
          og_image?: string | null
          published_at?: string
          slug?: string | null
          source?: string
          source_post_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      radar_issues: {
        Row: {
          ai_extracted: boolean
          created_at: string
          date: string
          id: string
          issue: number
          published_at: string
          source: string
          summary: string
          title: string
        }
        Insert: {
          ai_extracted?: boolean
          created_at?: string
          date: string
          id: string
          issue: number
          published_at?: string
          source?: string
          summary?: string
          title: string
        }
        Update: {
          ai_extracted?: boolean
          created_at?: string
          date?: string
          id?: string
          issue?: number
          published_at?: string
          source?: string
          summary?: string
          title?: string
        }
        Relationships: []
      }
      radar_items: {
        Row: {
          city: string
          id: string
          issue_id: string
          sort_order: number
          source: string
          title: string
        }
        Insert: {
          city?: string
          id?: string
          issue_id: string
          sort_order?: number
          source?: string
          title: string
        }
        Update: {
          city?: string
          id?: string
          issue_id?: string
          sort_order?: number
          source?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "radar_items_issue_id_fkey"
            columns: ["issue_id"]
            isOneToOne: false
            referencedRelation: "radar_issues"
            referencedColumns: ["id"]
          },
        ]
      }
      registrations: {
        Row: {
          business_type: string
          created_at: string
          description: string
          email: string
          id: string
          identity_type: string
          name: string
          phone: string
          project_name: string
          status: string
        }
        Insert: {
          business_type: string
          created_at?: string
          description?: string
          email: string
          id?: string
          identity_type: string
          name: string
          phone: string
          project_name?: string
          status?: string
        }
        Update: {
          business_type?: string
          created_at?: string
          description?: string
          email?: string
          id?: string
          identity_type?: string
          name?: string
          phone?: string
          project_name?: string
          status?: string
        }
        Relationships: []
      }
      review_queue: {
        Row: {
          assigned_to: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          extracted_item_id: string
          id: string
          reason: string | null
          reviewed_at: string | null
          status: string
          target_type: string
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          extracted_item_id: string
          id?: string
          reason?: string | null
          reviewed_at?: string | null
          status?: string
          target_type: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          extracted_item_id?: string
          id?: string
          reason?: string | null
          reviewed_at?: string | null
          status?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_queue_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_queue_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_queue_extracted_item_id_fkey"
            columns: ["extracted_item_id"]
            isOneToOne: false
            referencedRelation: "extracted_items"
            referencedColumns: ["id"]
          },
        ]
      }
      search_history: {
        Row: {
          created_at: string
          fingerprint: string
          id: string
          query: string
          result_count: number
          source: string
        }
        Insert: {
          created_at?: string
          fingerprint: string
          id?: string
          query: string
          result_count?: number
          source?: string
        }
        Update: {
          created_at?: string
          fingerprint?: string
          id?: string
          query?: string
          result_count?: number
          source?: string
        }
        Relationships: []
      }
      tools: {
        Row: {
          ai_extracted: boolean
          category: string
          created_at: string
          description: string
          id: string
          name: string
          og_image: string | null
          platforms: string[]
          pricing: string | null
          published_at: string
          source: string
          source_post_id: string | null
          summary: string | null
          url: string
        }
        Insert: {
          ai_extracted?: boolean
          category?: string
          created_at?: string
          description?: string
          id?: string
          name: string
          og_image?: string | null
          platforms?: string[]
          pricing?: string | null
          published_at?: string
          source?: string
          source_post_id?: string | null
          summary?: string | null
          url: string
        }
        Update: {
          ai_extracted?: boolean
          category?: string
          created_at?: string
          description?: string
          id?: string
          name?: string
          og_image?: string | null
          platforms?: string[]
          pricing?: string | null
          published_at?: string
          source?: string
          source_post_id?: string | null
          summary?: string | null
          url?: string
        }
        Relationships: []
      }
      users: {
        Row: {
          created_at: string
          display_name: string | null
          email: string
          id: string
          role: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          email: string
          id: string
          role?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string
          id?: string
          role?: string
        }
        Relationships: []
      }
      venues: {
        Row: {
          address: string | null
          ai_extracted: boolean | null
          amenities: string[] | null
          capacity: number | null
          city: string | null
          country: string | null
          created_at: string
          description: string | null
          id: string
          image: string | null
          name: string | null
          og_image: string | null
          price_range: string | null
          published_at: string | null
          source: string | null
          source_post_id: string | null
          summary: string | null
          type: string | null
          updated_at: string | null
          url: string | null
        }
        Insert: {
          address?: string | null
          ai_extracted?: boolean | null
          amenities?: string[] | null
          capacity?: number | null
          city?: string | null
          country?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image?: string | null
          name?: string | null
          og_image?: string | null
          price_range?: string | null
          published_at?: string | null
          source?: string | null
          source_post_id?: string | null
          summary?: string | null
          type?: string | null
          updated_at?: string | null
          url?: string | null
        }
        Update: {
          address?: string | null
          ai_extracted?: boolean | null
          amenities?: string[] | null
          capacity?: number | null
          city?: string | null
          country?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image?: string | null
          name?: string | null
          og_image?: string | null
          price_range?: string | null
          published_at?: string | null
          source?: string | null
          source_post_id?: string | null
          summary?: string | null
          type?: string | null
          updated_at?: string | null
          url?: string | null
        }
        Relationships: []
      }
      model_catalog: {
        Row: {
          capabilities: string[] | null
          category: string
          context_window: number | null
          created_at: string
          description: string
          domestic: boolean
          enabled: boolean
          hot: boolean
          id: string
          input_price: number | null
          multimodal: boolean
          name: string
          output_price: number | null
          provider: string
          sort_order: number
          updated_at: string
          url: string | null
        }
        Insert: {
          capabilities?: string[] | null
          category?: string
          context_window?: number | null
          created_at?: string
          description?: string
          domestic?: boolean
          enabled?: boolean
          hot?: boolean
          id?: string
          input_price?: number | null
          multimodal?: boolean
          name: string
          output_price?: number | null
          provider: string
          sort_order?: number
          updated_at?: string
          url?: string | null
        }
        Update: {
          capabilities?: string[] | null
          category?: string
          context_window?: number | null
          created_at?: string
          description?: string
          domestic?: boolean
          enabled?: boolean
          hot?: boolean
          id?: string
          input_price?: number | null
          multimodal?: boolean
          name?: string
          output_price?: number | null
          provider?: string
          sort_order?: number
          updated_at?: string
          url?: string | null
        }
        Relationships: []
      }

      view_log: {
        Row: {
          fingerprint: string
          id: string
          resource_id: string
          resource_type: string
          viewed_at: string
        }
        Insert: {
          fingerprint: string
          id?: string
          resource_id: string
          resource_type: string
          viewed_at?: string
        }
        Update: {
          fingerprint?: string
          id?: string
          resource_id?: string
          resource_type?: string
          viewed_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      approve_extracted_item:
        | {
            Args: { p_actor: string; p_id: string; p_overrides?: Json }
            Returns: Json
          }
        | {
            Args: { p_actor: string; p_item_id: string; p_overrides?: Json }
            Returns: string
          }
      exec_sql: { Args: { sql: string }; Returns: Json }
      get_active_ai_model: {
        Args: never
        Returns: {
          api_key: string
          base_url: string
          id: string
          label: string
          max_tokens: number
          model_name: string
          provider: string
          temperature: number
        }[]
      }
      like_product:
        | {
            Args: { p_fingerprint: string; p_product_id: string }
            Returns: number
          }
        | {
            Args: { p_fingerprint: string; p_product_id: string }
            Returns: number
          }
      opc_stats: { Args: never; Returns: Json }
      record_community_view: {
        Args: { p_community_id: string; p_fingerprint: string }
        Returns: undefined
      }
      record_news_view: {
        Args: { p_fingerprint: string; p_news_id: string }
        Returns: undefined
      }
      record_radar_view: {
        Args: { p_fingerprint: string; p_issue_id: string }
        Returns: undefined
      }
      record_search: {
        Args: {
          p_fingerprint: string
          p_query: string
          p_result_count: number
          p_source: string
        }
        Returns: undefined
      }
      reject_extracted_item:
        | {
            Args: { p_actor: string; p_id: string; p_reason?: string }
            Returns: undefined
          }
        | {
            Args: { p_actor: string; p_item_id: string; p_reason?: string }
            Returns: undefined
          }
      search_opc_content_embeddings: {
        Args: { match_count?: number; min_score?: number; query_text: string }
        Returns: {
          id: string
          metadata: Json
          score: number
          source_url: string
          text: string
        }[]
      }
      submit_registration: {
        Args: {
          p_business_type: string
          p_description?: string
          p_email: string
          p_identity_type: string
          p_name: string
          p_phone: string
          p_project_name?: string
        }
        Returns: string
      }
      upsert_promoted_item: {
        Args: { p_review_id: string; p_target_table: string }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

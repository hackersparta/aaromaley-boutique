{{-- Aaromaley admin sign-in: brand green with the gold logo (replaces Bagisto's plain page, 13 Dec 2026). --}}
<x-admin::layouts.anonymous>
    <x-slot:title>Sign in · Aaromaley Boutique</x-slot>

    @push('styles')
        <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Jost:wght@400;500;600&display=swap" rel="stylesheet">
        <style>
            body { background: #0B231D; }
            .aar-login { min-height: 100vh; display: grid; grid-template-columns: 1.1fr 1fr; font-family: "Jost", system-ui, sans-serif; color: #14201C;
                background: radial-gradient(1200px 700px at 20% 30%, #1d5444 0%, #17483B 35%, #0B231D 100%); }
            .aar-brand { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 22px; padding: 48px; overflow: hidden; }
            .aar-brand::before { content: ""; position: absolute; inset: 28px; border: 1px solid rgba(201,160,74,.35); border-radius: 22px; pointer-events: none; }
            .aar-brand::after { content: ""; position: absolute; inset: 36px; border: 1px solid rgba(201,160,74,.15); border-radius: 18px; pointer-events: none; }
            .aar-brand img { width: min(420px, 70%); height: auto; filter: drop-shadow(0 12px 30px rgba(0,0,0,.35)); }
            .aar-brand p { font-family: "Cormorant Garamond", Georgia, serif; font-size: 22px; color: #F6EEDC; letter-spacing: .04em; text-align: center; margin: 0; }
            .aar-brand small { color: #BCC5B9; font-size: 13px; letter-spacing: .18em; text-transform: uppercase; }
            .aar-side { display: flex; align-items: center; justify-content: center; padding: 32px; }
            .aar-card { width: 100%; max-width: 400px; background: #FAF6EE; border-radius: 20px; padding: 36px 32px 28px; box-shadow: 0 30px 80px rgba(0,0,0,.35); border-top: 4px solid #C9A04A; }
            .aar-card .aar-mini { display: none; width: 88px; margin: 0 auto 10px; }
            .aar-card h1 { font-family: "Cormorant Garamond", Georgia, serif; font-size: 32px; font-weight: 600; color: #17483B; margin: 0 0 4px; }
            .aar-card .aar-sub { color: #5F665F; font-size: 14px; margin: 0 0 22px; }
            .aar-card label { color: #14201C !important; font-weight: 500 !important; }
            .aar-card input { width: 100% !important; background: #fff !important; border: 1px solid #E4DACA !important; border-radius: 10px !important; padding: 11px 14px !important; font-size: 15px !important; color: #14201C !important; }
            .aar-card input:focus { border-color: #C9A04A !important; box-shadow: 0 0 0 3px rgba(201,160,74,.25) !important; outline: none !important; }
            .aar-card .icon-view, .aar-card .icon-view-close { top: 47px !important; color: #5F665F; }
            .aar-btn { width: 100%; margin-top: 8px; border: 0; border-radius: 10px; padding: 12px 16px; font-size: 15px; font-weight: 600; letter-spacing: .03em; color: #FAF6EE; cursor: pointer;
                background: linear-gradient(135deg, #17483B, #0B231D); box-shadow: 0 8px 20px rgba(23,72,59,.3); transition: transform .15s, box-shadow .15s; }
            .aar-btn:hover { transform: translateY(-1px); box-shadow: 0 12px 26px rgba(23,72,59,.38); }
            .aar-forgot { display: block; text-align: center; margin-top: 16px; font-size: 13px; color: #97702E; font-weight: 500; }
            .aar-forgot:hover { text-decoration: underline; }
            .aar-foot { margin-top: 22px; padding-top: 16px; border-top: 1px solid #E4DACA; text-align: center; font-size: 12px; color: #99998C; }
            @media (max-width: 900px) {
                .aar-login { grid-template-columns: 1fr; }
                .aar-brand { display: none; }
                .aar-card .aar-mini { display: block; }
                .aar-side { min-height: 100vh; }
            }
        </style>
    @endpush

    <div class="aar-login">
        <div class="aar-brand">
            <img src="/brand/aaromaley-logo-transparent.png" alt="Aaromaley Boutique">
            <p>Every saree, handled with care.</p>
            <small>Shop admin</small>
        </div>

        <div class="aar-side">
            <div class="aar-card">
                <img class="aar-mini" src="/brand/aaromaley-logo-transparent.png" alt="Aaromaley Boutique">
                <h1>Welcome back</h1>
                <p class="aar-sub">Sign in to manage orders, sarees and shipping.</p>

                <x-admin::form :action="route('admin.session.store')">
                    <x-admin::form.control-group>
                        <x-admin::form.control-group.label class="required">
                            @lang('admin::app.users.sessions.email')
                        </x-admin::form.control-group.label>

                        <x-admin::form.control-group.control
                            type="email"
                            id="email"
                            name="email"
                            rules="required|email"
                            :label="trans('admin::app.users.sessions.email')"
                            placeholder="you@aaromaleyboutique.com"
                        />

                        <x-admin::form.control-group.error control-name="email" />
                    </x-admin::form.control-group>

                    <x-admin::form.control-group class="relative w-full">
                        <x-admin::form.control-group.label class="required">
                            @lang('admin::app.users.sessions.password')
                        </x-admin::form.control-group.label>

                        <x-admin::form.control-group.control
                            type="password"
                            class="ltr:pr-10 rtl:pl-10"
                            id="password"
                            name="password"
                            rules="required|min:6"
                            :label="trans('admin::app.users.sessions.password')"
                            :placeholder="trans('admin::app.users.sessions.password')"
                        />

                        <span
                            class="icon-view absolute -translate-y-2/4 cursor-pointer text-2xl ltr:right-3 rtl:left-3"
                            onclick="switchVisibility()"
                            id="visibilityIcon"
                            role="button"
                            aria-label="Show or hide password"
                            tabindex="0"
                        ></span>

                        <x-admin::form.control-group.error control-name="password" />
                    </x-admin::form.control-group>

                    <button class="aar-btn" aria-label="{{ trans('admin::app.users.sessions.submit-btn') }}">
                        @lang('admin::app.users.sessions.submit-btn')
                    </button>

                    <a class="aar-forgot" href="{{ route('admin.forget_password.create') }}">
                        @lang('admin::app.users.sessions.forget-password-link')
                    </a>
                </x-admin::form>

                <div class="aar-foot">© {{ date('Y') }} Aaromaley Boutique</div>
            </div>
        </div>
    </div>

    @push('scripts')
        <script>
            function switchVisibility() {
                let passwordField = document.getElementById("password");
                let visibilityIcon = document.getElementById("visibilityIcon");

                passwordField.type = passwordField.type === "password" ? "text" : "password";
                visibilityIcon.classList.toggle("icon-view-close");
            }
        </script>
    @endpush
</x-admin::layouts.anonymous>

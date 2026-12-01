@phase1 @e2 @api @bdd
Feature: Backend validation and normalization (E2)
  The API must validate inputs, reject unknown fields, and normalize supported fields.

  Background:
    Given the API base URL is configured

  @negative @regression
  Scenario: Create todo rejects missing title
    When I send a POST request to "/api/todos" with JSON body:
      """
      {"category":"work","priority":"high"}
      """
    Then the response status should be 400
    And the response JSON should match the error envelope
    And the error code should be "BAD_REQUEST"
    And the error details should include a field error for "title"

  @negative @regression
  Scenario: Create todo rejects unknown field
    When I send a POST request to "/api/todos" with JSON body:
      """
      {"title":"Buy milk","unknownField":"x"}
      """
    Then the response status should be 400
    And the response JSON should match the error envelope
    And the error code should be "BAD_REQUEST"
    And the error details should include a field error for "unknownField"

  @negative @regression
  Scenario: Update todo rejects unknown field
    Given a todo exists with title "Sample" and priority "medium"
    When I send a PUT request to "/api/todos/{id}" with JSON body:
      """
      {"title":"Updated","extra":"no"}
      """
    Then the response status should be 400
    And the response JSON should match the error envelope
    And the error code should be "BAD_REQUEST"
    And the error details should include a field error for "extra"

  @negative @regression
  Scenario: List todos rejects unknown query parameter
    When I send a GET request to "/api/todos?unexpected=1"
    Then the response status should be 400
    And the response JSON should match the error envelope
    And the error code should be "BAD_REQUEST"
    And the error details should include a field error for "unexpected"

  @positive @regression
  Scenario: Create todo normalizes whitespace and canonicalizes priority
    When I send a POST request to "/api/todos" with JSON body:
      """
      {"title":"  Trim me  ","category":"  Work  ","priority":"HIGH"}
      """
    Then the response status should be 201
    And the response JSON should be a todo
    And the todo title should be "Trim me"
    And the todo category should be "Work"
    And the todo priority should be "high"

  @negative @regression
  Scenario Outline: Create todo rejects invalid priority
    When I send a POST request to "/api/todos" with JSON body:
      """
      {"title":"Test","priority":<priority_json>}
      """
    Then the response status should be 400
    And the response JSON should match the error envelope
    And the error code should be "BAD_REQUEST"
    And the error details should include a field error for "priority"

    Examples:
      | priority_json |
      | "urgent"     |
      | 5            |
      | null         |

  @negative @regression
  Scenario: Update todo returns NOT_FOUND for unknown id
    When I send a PUT request to "/api/todos/999999" with JSON body:
      """
      {"title":"Does not matter"}
      """
    Then the response status should be 404
    And the response JSON should match the error envelope
    And the error code should be "NOT_FOUND"
